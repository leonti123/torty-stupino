// Minimal .xlsx writer: stored zip, inline strings, no libraries.
const enc=new TextEncoder()
const table=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n})
function crc(bytes){
  let c=~0
  for(const b of bytes)c=table[(c^b)&255]^(c>>>8)
  return ~c>>>0
}
function zip(files){
  const parts=[],central=[]
  let offset=0
  for(const [name,text] of files){
    const title=enc.encode(name),data=enc.encode(text),head=new DataView(new ArrayBuffer(30)),dir=new DataView(new ArrayBuffer(46))
    head.setUint32(0,0x04034b50,true);dir.setUint32(0,0x02014b50,true);dir.setUint16(4,20,true)
    // Shared fields sit two bytes further in the central directory. 0x5b9b is an arbitrary valid date.
    for(const [v,at] of [[head,4],[dir,6]]){
      v.setUint16(at,20,true);v.setUint16(at+2,0x800,true);v.setUint16(at+8,0x5b9b,true)
      v.setUint32(at+10,crc(data),true);v.setUint32(at+14,data.length,true);v.setUint32(at+18,data.length,true);v.setUint16(at+22,title.length,true)
    }
    dir.setUint32(42,offset,true)
    parts.push(head.buffer,title,data);central.push(dir.buffer,title)
    offset+=30+title.length+data.length
  }
  const size=central.reduce((a,x)=>a+x.byteLength,0),end=new DataView(new ArrayBuffer(22))
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true)
  end.setUint32(12,size,true);end.setUint32(16,offset,true)
  return new Blob([...parts,...central,end.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
const esc=v=>String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const letter=i=>i<26?String.fromCharCode(65+i):letter(Math.floor(i/26)-1)+letter(i%26)
function value(v,kind,at){
  if(v===''||v==null)return ''
  if(kind==='date'){const [y,m,d]=v.split('-').map(Number);return `<c r="${at}" s="2"><v>${(Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/864e5}</v></c>`}
  if(kind==='money'||kind==='number')return `<c r="${at}" s="${kind==='money'?3:0}"><v>${Number(v)}</v></c>`
  return `<c r="${at}" s="4" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
}
// sheets: [{name, columns:[[title,width,kind]], rows:[[...]]}]
export function workbook(sheets){
  const ns='http://schemas.openxmlformats.org/',main=ns+'spreadsheetml/2006/main',rel=ns+'officeDocument/2006/relationships',xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const pages=sheets.map(({columns,rows})=>{
    const last=letter(columns.length-1)
    return xml+`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns.map(([,w],i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${columns.map(([t],i)=>`<c r="${letter(i)}1" s="1" t="inlineStr"><is><t>${esc(t)}</t></is></c>`).join('')}</row>${rows.map((r,n)=>`<row r="${n+2}">${r.map((v,i)=>value(v,columns[i][2],letter(i)+(n+2))).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${last}${rows.length+1}"/></worksheet>`
  })
  const styles=xml+`<styleSheet xmlns="${main}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF571B39"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf applyAlignment="1"><alignment vertical="top"/></xf><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf numFmtId="4" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  return zip([
    ['[Content_Types].xml',xml+`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${pages.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels',xml+`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',xml+`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((s,i)=>`<sheet name="${esc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',xml+`<Relationships xmlns="${ns}package/2006/relationships">${pages.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${pages.length+1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml',styles],
    ...pages.map((p,i)=>[`xl/worksheets/sheet${i+1}.xml`,p])
  ])
}
