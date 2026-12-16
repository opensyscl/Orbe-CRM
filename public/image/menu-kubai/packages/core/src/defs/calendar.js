import{defineIcon as g,KR as s,CR as d,f as o,OL as i,R as f,rp as c,rr as h,at as l}from"../kit.js";const $=17,p=18;var m=g({name:"calendar",allow:{text:"the date is the point of the icon"},category:"time",tags:["date","day","schedule","event"],variants:["plus","minus","check","x","clock","search","heart","star","sync","lock","alert","cog"],svg:t=>{const e=h(5.2,3.4,20.6,19.4,s),a=c(f(8.2,9,14.6,10.8),[0,0,d,d]),n=c(f(5.2,3.4,20.6,5.6),[s,s,0,0]),r=h(10.4,1.6,1.8,3.8,.9)+h(18.8,1.6,1.8,3.8,.9);return`
    <g filter="${t.sh}"><path d="${e}" fill="${t.loS}"/></g>
    <path d="${a}" fill="#fff"/>
    <text x="15.5" y="17.4" text-anchor="middle" font-size="8.4" font-weight="700" data-t="fill:#81B0FF">${p}</text>
    <g data-n="sheet"><path d="${a}" fill="#fff"/>
      <text x="15.5" y="17.4" text-anchor="middle" font-size="8.4" font-weight="700" data-t="fill:#4389FF">${$}</text>
      <path data-n="shade" d="${a}" data-t="fill:#4389FF" opacity="0"/></g>
    <path d="${e}" ${i}/>
    <g filter="${t.hi}"><path d="${n}" fill="${t.upS}"/></g>
    <path d="${n}" ${i}/>
    <g data-n="rings"><path d="${r}" fill="#fff"/><path d="${r}" ${i}/></g>`},target:t=>({o:t?1:0,rings:t?-.6:0}),draw(t,e){const a=Math.max(0,Math.min(1,t.o)),n=Math.cos(a*Math.PI/2);l(e.sheet,{transform:`translate(0 9) scale(1 ${o(Math.max(.001,n))}) translate(0 -9)`,opacity:a>.985?0:1}),l(e.shade,{opacity:o(.45*Math.sin(a*Math.PI/2))}),l(e.rings,{transform:`translate(0 ${o(t.rings)})`})}});export{m as default};
