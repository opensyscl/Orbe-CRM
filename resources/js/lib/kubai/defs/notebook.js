import{defineIcon as $,KR as c,CR as f,f as n,OL as h,ACC as g,DEEP as i,DEEPS as m,R as v,rp as k,rr as e,lines as p,at as o}from"../kit.js";var y=$({name:"notebook",category:"files",tags:["journal","diary","notes","spiral"],variants:["plus","check","x","heart","star","lock","search","sparkle","clock"],svg:a=>{const t=e(6.3,1,18.4,23,c),s=[5.5,10.2,14.8,19.5].map(l=>e(3.8,l-1.2,7.4,2.4,1.2)).join("");return`
    <g filter="${a.sh}"><g filter="${a.hi}"><path d="${t}" fill="${a.loS}"/></g></g>
    <path d="${t}" ${h}/>
    <path d="${e(9.4,3,13.3,19,f)}" fill="#fff"/>
    <path d="${p(13.4,8.4,[7.4,5])}" ${g}/>
    <g data-n="cvG"><g filter="${a.hi}"><path data-n="cv" fill="${a.upS}"/></g>
      <path data-n="shade" ${i} opacity="0"/>
      <path data-n="cvO" ${h}/>
      <g data-n="label"><path d="${p(13.4,7.4,[7])}" class="ln" ${m} stroke-opacity=".55"/></g></g>
    <path d="${s}" ${i}/>`},target:a=>({o:a?1:0}),draw(a,t){const s=Math.max(0,Math.min(1,a.o)),l=Math.cos(s*Math.PI/2),d=15.3*l,r=k(v(9.4,1,d,23),[1.6,c,c,1.6]);o(t.cv,{d:r}),o(t.cvO,{d:r}),o(t.shade,{d:r,opacity:n(.4*Math.sin(s*Math.PI/2))}),o(t.label,{transform:`translate(9.4 0) scale(${n(Math.max(.001,l))} 1) translate(-9.4 0)`}),o(t.cvG,{opacity:s>.985?0:1})}});export{y as default};
