'use strict';
/* Read the standard ZIP/OOXML structure emitted by Excel, without transmitting workbook bytes. */
window.readIceWorkbook=async function(file){
 if(!/\.xlsx$/i.test(file.name))throw new Error('Please choose an .xlsx file.');
 if(file.size>35*1024*1024)throw new Error('Workbook exceeds the 35 MB limit.');
 const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer), dec=new TextDecoder();
 const u16=o=>view.getUint16(o,true),u32=o=>view.getUint32(o,true);
 let eocd=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(u32(p)===0x06054b50){eocd=p;break}
 if(eocd<0)throw new Error('Cannot read ZIP directory. Save the workbook as .xlsx in Excel.');
 const files=new Map();let p=u32(eocd+16), n=u16(eocd+10);
 for(let i=0;i<n;i++){if(u32(p)!==0x02014b50)throw new Error('Invalid ZIP entry.');let method=u16(p+10),size=u32(p+20),uncompressed=u32(p+24),nameLen=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42),name=dec.decode(bytes.subarray(p+46,p+46+nameLen));files.set(name,{method,size,uncompressed,offset});p+=46+nameLen+extra+comment}
 async function read(name){let z=files.get(name);if(!z)return null;if(z.uncompressed>50*1024*1024)throw new Error('Worksheet is too large.');let off=z.offset;if(u32(off)!==0x04034b50)throw new Error('Invalid local ZIP entry');let start=off+30+u16(off+26)+u16(off+28), b=bytes.slice(start,start+z.size);if(z.method===0)return dec.decode(b);if(z.method!==8)throw new Error('Unsupported workbook compression.');return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()}
 const parser=new DOMParser();function parse(s){if(!s)return null;let d=parser.parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw new Error('Invalid workbook XML.');return d}
 const tags=(d,name)=>d?Array.from(d.getElementsByTagNameNS('*',name)):[];
 const direct=(d,name)=>Array.from(d?.children||[]).find(x=>x.localName===name);
 const t=(d,name)=>tags(d,name)[0]?.textContent||'';
 let workbook=parse(await read('xl/workbook.xml')), rel=parse(await read('xl/_rels/workbook.xml.rels'));if(!workbook||!rel)throw new Error('Workbook structure was not recognized.');
 let targets=new Map(tags(rel,'Relationship').map(x=>[x.getAttribute('Id'),x.getAttribute('Target')]));
 let sheets=tags(workbook,'sheet').map(x=>{let target=targets.get(x.getAttribute('r:id')||x.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'));return {name:x.getAttribute('name'),path:target?.startsWith('/')?target.slice(1):'xl/'+target}});
 let strings=tags(parse(await read('xl/sharedStrings.xml')),'si').map(si=>tags(si,'t').map(n=>n.textContent).join(''));
 const themeColors=['#FFFFFF','#000000','#E7E6E6','#44546A','#4472C4','#ED7D31','#A5A5A5','#FFC000','#5B9BD5','#70AD47','#0563C1','#954F72'];
 let styles=parse(await read('xl/styles.xml')), styleRoot=styles?.documentElement;
 let xfs=Array.from(direct(styleRoot,'cellXfs')?.children||[]), fonts=Array.from(direct(styleRoot,'fonts')?.children||[]), fills=Array.from(direct(styleRoot,'fills')?.children||[]);
 const color=(node,fallback)=>{if(!node)return fallback;let rgb=node.getAttribute('rgb');if(rgb)return '#'+rgb.slice(-6);let theme=node.getAttribute('theme');return theme!==null?themeColors[Number(theme)]||fallback:fallback};
 function colors(style,old){let xf=xfs[Number(style)||0];let font=fonts[Number(xf?.getAttribute('fontId'))||0],fill=fills[Number(xf?.getAttribute('fillId'))||0];return {bg:color(tags(fill,'fgColor')[0],old?.bg||'#26364d'),fg:color(tags(font,'color')[0],old?.fg||'#ffffff')}}
 function col(ref){let count=0;for(let x of (ref.match(/^[A-Z]+/)||[''])[0])count=count*26+x.charCodeAt(0)-64;return count-1}
 async function getSheet(name){let sheet=sheets.find(s=>s.name.toLowerCase()===name.toLowerCase());if(!sheet)throw new Error('Missing worksheet: '+name);let doc=parse(await read(sheet.path));if(!doc)throw new Error('Missing XML for '+name);let rows=tags(doc,'row').map(row=>{let values=[],style=[];for(let cell of tags(row,'c')){let i=col(cell.getAttribute('r')||'');if(i<0||i>100)continue;let type=cell.getAttribute('t'),raw=direct(cell,'v')?.textContent,val=null;if(type==='s')val=strings[Number(raw)]??null;else if(type==='inlineStr')val=tags(cell,'t').map(x=>x.textContent).join('');else if(type==='b')val=raw==='1';else if(type==='str')val=raw??null;else if(type==='e')val=null;else if(raw!==undefined)val=Number.isFinite(Number(raw))&&raw!==''?Number(raw):raw;values[i]=val;style[i]=cell.getAttribute('s')}return {values,style}});return rows}
 let [skRows,gRows,lRows,tRows]=await Promise.all(['All Skaters','Goalie Data','Line Combinations','Dropdown Lists'].map(getSheet));
 let matchSheet=sheets.find(s=>/matchups/i.test(s.name));if(!matchSheet)throw new Error('Missing matchups worksheet.');let mRows=await getSheet(matchSheet.name);
 function mapped(rows,fields,required){let header=rows.find(r=>String(r.values[0]).trim().toLowerCase()==='team');if(!header)throw new Error('Missing Team header.');let indexes=Object.fromEntries(Object.entries(fields).map(([k,aliases])=>[k,header.values.findIndex(h=>aliases.some(a=>String(h||'').trim().toLowerCase()===a.toLowerCase()))]));for(let k of required)if(indexes[k]<0)throw new Error('Missing column: '+fields[k][0]);return rows.slice(rows.indexOf(header)+1).map(r=>Object.fromEntries(Object.keys(fields).map(k=>[k,indexes[k]>=0?r.values[indexes[k]]??null:null]))).filter(r=>r.team&&required.every(k=>r[k]!==null&&r[k]!==''))}
 const codes=tRows.filter(r=>/^[A-Z]{3}$/.test(String(r.values[0]))&&typeof r.values[1]==='string');
 let teams=codes.map(r=>({code:r.values[0],name:r.values[1],...colors(r.style[1],window.ICE_DATA.teams.find(t=>t.code===r.values[0]))}));if(teams.length<2)throw new Error('Dropdown Lists has no recognizable teams.');
 const skaters=mapped(skRows,{team:['Team'],name:['Skater'],pos:['Pos'],xg5:['Last 5 xG'],xgRate:['xG / Game'],games5:['Games'],toi:['Avg TOI (min)'],shots:['Shots (5)'],goals:['Goals (5)'],last:['Last Game'],xg10:['Last 10 xG'],games10:['Games (10)'],rank:['Rank key'],injury:['Injury report']},['team','name','xg5','games5']);
 const goalies=mapped(gRows,{team:['Team'],name:['Goalie'],games5:['Games (5)'],last:['Last Game'],gsax5:['GSAx (5)'],sv5:['SV% (5)'],gaa5:['GAA (5)'],hd5:['HD stop proxy (5)'],gsax10:['GSAx (10)'],sv10:['SV% (10)'],gaa10:['GAA (10)'],games10:['Games (10)'],key:['Lookup key']},['team','name']);
 const lines=mapped(lRows,{team:['Team'],name:['Combination'],type:['Type'],games:['Games'],toi:['TOI (min)'],xgf:['xG For'],xga:['xG Against'],share:['xG Share'],last:['Last Game']},['team','name']);
 const matchups=mapped(mRows,{team:['Team'],opponent:['Opponent'],venue:['Venue'],start:['Start (ET)'],goalie:['Opposing goalie'],status:['Status'],source:['Source'],date:['Date']},['team','opponent']);
 let valid=new Set(teams.map(t=>t.code)), filter=rows=>rows.filter(r=>valid.has(r.team));
 if(!skaters.length||!goalies.length||!lines.length||!matchups.length)throw new Error('One or more required worksheets have no usable data.');
 const iso=v=>{if(!v)return null;let s=String(v);if(/^\d{8}$/.test(s))return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6);if(/^\d{4}-\d\d-\d\d/.test(s))return s.slice(0,10);if(typeof v==='number'&&v>30000&&v<90000)return new Date(Date.UTC(1899,11,30)+v*86400000).toISOString().slice(0,10);return null};
 let date=matchups.map(m=>iso(m.date)).find(Boolean);if(!date)throw new Error('Matchups must include a valid Date column.');
 let through=skaters.map(m=>iso(m.last)).filter(Boolean).sort().pop()||date;
 return {teams,skaters:filter(skaters),goalies:filter(goalies),lines:filter(lines),matchups:filter(matchups),date,through,source:file.name}
};
