import{defineIcon as g,f as o,OL as i,circ as s,frontPiece as f,at as a}from"../kit.js";var $=g({name:"download",category:"arrows",tags:["save","get","arrow down","import"],svg:t=>`
    <g filter="${t.sh}"><g filter="${t.hi}"><path d="${s(15.5,12.5,11.5)}" fill="${t.loS}"/></g></g>
    <path d="${s(15.5,12.5,11.5)}" ${i}/>
    <path data-n="arrow" fill="none" stroke="#fff" data-w="stroke" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <g filter="${t.hi}"><path data-n="seg" fill="${t.upS}"/></g>
    <path data-n="segO" ${i}/>`,target:t=>({tip:t?13.4:12.4,chord:t?16.6:15.6}),draw(t,e){const r=t.tip;a(e.arrow,{d:`M15.5 ${o(r-9.4)}V${o(r)}M11.9 ${o(r-3.6)}L15.5 ${o(r)}L19.1 ${o(r-3.6)}`});const d=[15.5,12.5,11.5],n=f(d,d,t.chord,2);a(e.seg,{d:n}),a(e.segO,{d:n})}});export{$ as default};
