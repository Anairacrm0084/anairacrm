import {adminDb} from '../../../../lib/server/provider';

export const runtime='nodejs';

const json=(body,status=200)=>Response.json(body,{status});
const retryDelay=(attempt)=>Math.min(3600000,60000*(2**Math.max(1,attempt)));

export async function POST(req){
  const secret=String(process.env.CRON_SECRET||'').trim();
  if(!secret||req.headers.get('authorization')!==`Bearer ${secret}`)return json({ok:false,error:'Unauthorized worker request.'},401);
  try{
    const db=adminDb();
    const now=new Date();
    const nowIso=now.toISOString();
    const staleBefore=new Date(now.getTime()-15*60*1000).toISOString();

    // Recover jobs left in processing if a server execution was interrupted.
    await db.from('anaira_notification_queue')
      .update({status:'queued',scheduled_at:nowIso,last_error:'Recovered stale processing job.',updated_at:nowIso})
      .eq('status','processing').lt('updated_at',staleBefore);

    const {data:jobs,error}=await db.from('anaira_notification_queue')
      .select('id,recipient,subject,body,attempts,max_attempts')
      .eq('channel','email').eq('template_key','new_hospitality_booking')
      .eq('status','queued').lte('scheduled_at',nowIso)
      .order('scheduled_at',{ascending:true}).limit(30);
    if(error)throw error;

    if(!jobs?.length)return json({ok:true,claimed:0,sent:0,failed:0,remaining:0});

    const apiKey=String(process.env.RESEND_API_KEY||'').trim();
    const from=String(process.env.RESEND_FROM||process.env.SEO_REPORT_FROM||'').trim();
    if(!apiKey||!from)throw new Error('Resend is not configured. Existing RESEND_API_KEY and RESEND_FROM are required.');

    let claimed=0,sent=0,failed=0;
    for(const job of jobs){
      const attempt=Number(job.attempts||0)+1;
      const {data:claim,error:claimError}=await db.from('anaira_notification_queue')
        .update({status:'processing',attempts:attempt,updated_at:new Date().toISOString()})
        .eq('id',job.id).eq('status','queued').select('id').maybeSingle();
      if(claimError)throw claimError;
      if(!claim)continue;
      claimed++;
      try{
        const response=await fetch('https://api.resend.com/emails',{
          method:'POST',
          headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
          body:JSON.stringify({from,to:[job.recipient],subject:job.subject||'New booking received — ANAIRA Stays',text:job.body||'A new booking has been received for your property.'})
        });
        const result=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(result.message||'Resend rejected booking email.');
        const {error:updateError}=await db.from('anaira_notification_queue').update({
          status:'sent',provider:'resend',provider_message_id:result.id||null,
          sent_at:new Date().toISOString(),last_error:null,updated_at:new Date().toISOString()
        }).eq('id',job.id).eq('status','processing');
        if(updateError)throw updateError;
        sent++;
      }catch(error){
        const exhausted=attempt>=Number(job.max_attempts||3);
        const {error:updateError}=await db.from('anaira_notification_queue').update({
          status:exhausted?'failed':'queued',
          scheduled_at:new Date(Date.now()+retryDelay(attempt)).toISOString(),
          last_error:String(error?.message||'Email delivery failed').slice(0,1000),
          updated_at:new Date().toISOString()
        }).eq('id',job.id).eq('status','processing');
        if(updateError)throw updateError;
        failed++;
      }
    }
    return json({ok:true,claimed,sent,failed});
  }catch(error){
    console.error('[ANAIRA booking email worker]',error?.message||error);
    return json({ok:false,error:error?.message||'Booking email worker failed.'},500);
  }
}
