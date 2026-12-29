// MIT · ai_assisted: true · human_reviewed: false
export const portraitStyle=`
dialog.portrait54{
  --paper:#fff6dc;--rim:#f6ce83;--line:#f3ce893d;
  inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;
  background:none;color:var(--paper);border:0;padding:0;margin:0;
  font:16px/1.5 system-ui,sans-serif;box-shadow:none;text-shadow:none;outline:none;
}
.portrait54::backdrop{background:#06132375}
.portrait54.starfin-shoot::backdrop{background:transparent}
html.gp-busy #hud{visibility:hidden}
.portrait54 .starfin-pick{
  position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
  background:linear-gradient(135deg,#173847fc,#111d30fc);
  width:min(428px,90vw);max-height:90dvh;overflow:auto;
  padding:30px 36px 24px;border:1px solid #e8bd78;box-shadow:0 14px 70px #0516278c;
}
.starfin-place,.starfin-caption{color:var(--rim);font:600 13px/1.6 system-ui,sans-serif;letter-spacing:.14em}
.starfin-place:before{content:"✦";font-size:16px;margin-right:10px}
.starfin-pick h2{font:600 24px/1.4 Georgia,"Noto Serif TC",serif;letter-spacing:.05em;margin:5px 0 23px}
.starfin-tip{margin-top:22px;text-align:center;color:#bcd3da;font-size:13px}
.portrait54 button.starfin-invite{
  width:100%;margin:9px 0;display:flex;align-items:center;gap:12px;
  font:500 17px/1.5 system-ui,sans-serif;letter-spacing:.04em;
  color:var(--paper);border:1px solid var(--line);padding:13px 17px;background:#b7eaff09;
}
.starfin-invite:before{content:"";width:7px;height:7px;transform:rotate(45deg);border:1px solid var(--rim)}
.starfin-invite small{margin-left:auto;font:13px system-ui,sans-serif;letter-spacing:.04em;color:#bcd3da}
.portrait54 button.starfin-invite:is(:focus-visible,:hover){border-color:var(--rim);background:#fbe29d14;outline:none}
.starfin-invite:is(:focus-visible,:hover):before{background:var(--rim)}
.portrait54 button.starfin-close{position:absolute;top:13px;right:13px;color:var(--paper);padding:0;background:none;font:24px/34px Arial;border:0;width:34px}
.portrait54 .gp-preview{background:linear-gradient(155deg,#081828e8,#0e1d32eb);padding:0}
.portrait54 .gp-card{gap:13px;max-height:98dvh;overflow:visible}
.portrait54 .gp-card img{--gp-room:calc(100dvh - 154px);border-radius:1px;border:1px solid var(--rim);box-shadow:0 8px 32px #030d19}
.portrait54 .gp-row button,.portrait54 .gp-close{
  font:500 15px/1.4 system-ui,sans-serif;letter-spacing:.025em;
  border:1px solid #f7dca37d;border-radius:3px;background:#122a3e;color:var(--paper);
}
.portrait54 .gp-close{border-radius:50%;right:-18px;top:-18px;padding:0;font-size:18px}
.portrait54 .gp-row button.gp-main{background:var(--rim);color:#142837}
.portrait54 .gp-row button:disabled{color:#b0d7d6}
.portrait54 button:is(:focus-visible,:hover):enabled{outline:1px solid var(--paper);outline-offset:3px}
@media(prefers-reduced-motion:reduce){.portrait54 .gp-flash{display:none}}
`;
