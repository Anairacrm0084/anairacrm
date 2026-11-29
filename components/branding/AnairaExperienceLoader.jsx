export default function AnairaExperienceLoader({
  title = 'Hospitality Experience',
  subtitle = 'A more thoughtful way to discover your stay',
}) {
  return (
    <main className="anaira-experience-loader" role="status" aria-live="polite">
      <div className="anaira-loader-content">
        <div className="anaira-loader-mark">
          <span className="anaira-loader-orbit anaira-loader-orbit-one" />
          <span className="anaira-loader-orbit anaira-loader-orbit-two" />
          <img src="/assets/anaira-logo.webp" alt="ANAIRA" />
        </div>
        <div className="anaira-loader-brand">ANAIRA</div>
        <div className="anaira-loader-rule"><span /></div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        <div className="anaira-loader-dots" aria-hidden="true"><i /><i /><i /></div>
      </div>
      <style>{`
        .anaira-experience-loader{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;min-height:100svh;padding:24px;background:radial-gradient(ellipse at 50% 42%,#173a2d 0%,#0b2119 48%,#06140f 100%);color:#f8f3e8;overflow:hidden}
        .anaira-loader-content{display:flex;flex-direction:column;align-items:center;text-align:center;animation:anaira-loader-arrive .7s ease both}
        .anaira-loader-mark{position:relative;width:142px;height:142px;display:grid;place-items:center;margin-bottom:22px}
        .anaira-loader-mark img{position:relative;z-index:2;width:108px;height:108px;object-fit:contain;border-radius:50%;box-shadow:0 0 42px #c69b4c22}
        .anaira-loader-orbit{position:absolute;inset:4px;border:1px solid #c9a45c66;border-radius:50%;animation:anaira-loader-spin 5s linear infinite}
        .anaira-loader-orbit-one:before,.anaira-loader-orbit-two:before{content:"";position:absolute;width:7px;height:7px;border-radius:50%;background:#d5ad62;top:15px;left:23px;box-shadow:0 0 12px #d5ad62}
        .anaira-loader-orbit-two{inset:14px;border-style:dashed;border-color:#e4c78355;animation-direction:reverse;animation-duration:8s}
        .anaira-loader-orbit-two:before{top:auto;left:auto;right:12px;bottom:19px;width:5px;height:5px}
        .anaira-loader-brand{font:600 13px/1.2 Arial,sans-serif;letter-spacing:.42em;padding-left:.42em;color:#d7b46e}
        .anaira-loader-rule{width:150px;height:1px;background:#d7b46e33;margin:18px 0 19px;overflow:hidden}
        .anaira-loader-rule span{display:block;width:42%;height:100%;background:linear-gradient(90deg,transparent,#e0bd76,transparent);animation:anaira-loader-sweep 1.8s ease-in-out infinite}
        .anaira-experience-loader h1{margin:0;color:#fffaf0;font:500 clamp(25px,4vw,34px)/1.2 Georgia,serif;letter-spacing:.015em}
        .anaira-experience-loader p{margin:10px 0 0;color:#c9cbbb;font:400 12px/1.6 Arial,sans-serif;letter-spacing:.08em}
        .anaira-loader-dots{display:flex;gap:7px;margin-top:30px}
        .anaira-loader-dots i{width:5px;height:5px;border-radius:50%;background:#d7b46e;animation:anaira-loader-pulse 1s ease-in-out infinite}
        .anaira-loader-dots i:nth-child(2){animation-delay:.16s}.anaira-loader-dots i:nth-child(3){animation-delay:.32s}
        @keyframes anaira-loader-spin{to{transform:rotate(360deg)}}@keyframes anaira-loader-sweep{0%{transform:translateX(-120%)}100%{transform:translateX(260%)}}
        @keyframes anaira-loader-pulse{0%,80%,100%{opacity:.25;transform:scale(.7)}40%{opacity:1;transform:scale(1.25)}}
        @keyframes anaira-loader-arrive{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @media(prefers-reduced-motion:reduce){.anaira-loader-orbit,.anaira-loader-rule span,.anaira-loader-dots i,.anaira-loader-content{animation:none}}
      `}</style>
    </main>
  );
}
