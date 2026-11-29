'use client';

import {useEffect,useState} from 'react';
import {AppShell,Header,Section} from '../../../components';
import {supabase} from '../../../../lib/supabase';

const defaults={guest_phone_otp_enabled:true,guest_email_otp_enabled:false};

export default function GuestCheckoutOtpSettings(){
  const [form,setForm]=useState(defaults);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  useEffect(()=>{
    let alive=true;
    (async()=>{
      if(!supabase){if(alive){setError('Supabase client is unavailable.');setLoading(false);}return;}
      const {data,error}=await supabase.from('anaira_platform_settings')
        .select('key,value').in('key',Object.keys(defaults));
      if(!alive)return;
      if(error){setError(error.message);setLoading(false);return;}
      const next={...defaults};
      (data||[]).forEach(row=>{next[row.key]=row.value?.value??row.value;});
      setForm(next);setLoading(false);
    })();
    return()=>{alive=false;};
  },[]);

  const update=(key,value)=>setForm(current=>({...current,[key]:value}));

  async function save(event){
    event.preventDefault();setSaving(true);setMessage('');setError('');
    try{
      if(!supabase)throw new Error('Supabase client is unavailable.');
      const {data:{user}}=await supabase.auth.getUser();
      if(!user?.id)throw new Error('Please sign in again as Super Admin.');
      for(const [key,value] of Object.entries(form)){
        const {error}=await supabase.from('anaira_platform_settings').upsert(
          {key,value:{value},updated_by:user.id},{onConflict:'key'}
        );
        if(error)throw error;
      }
      setMessage('Guest checkout OTP settings saved successfully.');
    }catch(e){setError(e?.message||'Could not save OTP settings.');}
    finally{setSaving(false);}
  }

  const mode=form.guest_phone_otp_enabled&&form.guest_email_otp_enabled?'Phone + Email (both required)'
    :form.guest_phone_otp_enabled?'Phone OTP only'
    :form.guest_email_otp_enabled?'Email OTP only':'OTP verification disabled';

  return <AppShell active="/super-admin/booking-engine/guest-otp">
    <Header eyebrow="SUPER ADMIN • ANAIRA BOOKING ENGINE" title="Guest Checkout & OTP Settings"
      subtitle="Control which guest contact channels must be verified before a booking can proceed."/>
    <Section title="Checkout verification policy" meta="Applies to public hotel and stay checkout">
      <form className="card admin-form" onSubmit={save} style={{display:'grid',gap:18}}>
        {loading?<div className="notice">Loading saved OTP settings…</div>:<>
          <div style={{border:'1px solid #e4d8c5',borderRadius:14,padding:18,background:'#fffdf8',display:'grid',gap:14}}>
            <label className="check-field">
              <input type="checkbox" checked={!!form.guest_phone_otp_enabled}
                onChange={e=>update('guest_phone_otp_enabled',e.target.checked)}/>
              <span><strong>Phone OTP verification</strong><small style={{display:'block',color:'#766b60'}}>Require the guest to verify their mobile number.</small></span>
            </label>
            <label className="check-field">
              <input type="checkbox" checked={!!form.guest_email_otp_enabled}
                onChange={e=>update('guest_email_otp_enabled',e.target.checked)}/>
              <span><strong>Email OTP verification</strong><small style={{display:'block',color:'#766b60'}}>Require the guest to verify their email address.</small></span>
            </label>
          </div>
          <div className="notice"><strong>Current checkout mode:</strong> {mode}
            <br/>Both ON = both OTPs required. One ON = only that channel is required. Both OFF = OTP verification step is hidden.
          </div>
          <button className="btn primary" type="submit" disabled={saving}>{saving?'Saving…':'Save OTP Settings'}</button>
        </>}
        {message&&<div className="notice">{message}</div>}
        {error&&<div className="notice error">{error}</div>}
      </form>
    </Section>
  </AppShell>;
}
