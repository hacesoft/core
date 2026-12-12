/** GPS trasy: vlastní nezávislá implementace HaCeSOFT.
 * Předpony: s řetězec, n číslo, a pole, o objekt, b boolean, h DOM prvek.
 * 2026-12-06 / 0.31.5: časová řada nezávislá na GPS, nativní statistiky FIT a hranice pauz.
 * 2026-12-06 / 0.31.4: nativní souhrn jedné ověřené FIT session.
 * 2026-12-06 / 0.31.3: omezený ZIP import a kontrola CRC32 členů.
 * 2026-12-06 / 0.31.2: omezená obnova neukončeného FIT z Lezyne.
 * 2026-12-06 / 0.31.1: FIT decoder and shared file dispatch.
 * 2026-12-06 / 0.31.0: GPX 1.0/1.1, segmenty, vzdálenost, výškový profil.
 */
export interface TrackSample { lat: number | null; lon: number | null; ele: number | null; time: number | null; speed?: number | null; heartRate?: number | null; cadence?: number | null; power?: number | null; temperature?: number | null; recordedDistance?: number | null; timerBreakBefore?: true }
/** GPS bod má vždy platné souřadnice; vzorek telemetrie je mít nemusí. */
export interface TrackPoint extends TrackSample { lat: number; lon: number }
/** Nativní statistiky jedné FIT session, rychlost m/s, teplota °C. */
export interface TrackSensorSummary { avgSpeed?: number; maxSpeed?: number; avgTemperature?: number; maxTemperature?: number; minTemperature?: number; avgHeartRate?: number; maxHeartRate?: number; minHeartRate?: number; avgCadence?: number; maxCadence?: number; avgPower?: number; maxPower?: number }
/** Nativní souhrn FIT; metry, sekundy, kcal a UTC milisekundy, null = nezaznamenáno. */
export interface TrackSummary { start: number | null; duration: number | null; elapsed: number | null; distance: number | null; gain: number | null; loss: number | null; calories: number | null; sensors?: TrackSensorSummary }
export interface Track { name: string; segments: TrackPoint[][]; recovered?: true; summary?: TrackSummary; samples?: TrackSample[] }
export interface ProfilePoint { distance: number; point: TrackPoint; segment: number }
const nMaxBytes = 8 * 1024 * 1024
const nMaxPoints = 100000
const aNamespaces = ['', 'http://www.topografix.com/GPX/1/0', 'http://www.topografix.com/GPX/1/1']
/** Vrátí přímé potomky daného názvu a jmenného prostoru. Bez vedlejších účinků. */
function children(hParent: Element, sName: string): Element[] {
  return Array.from(hParent.children).filter(hChild => hChild.localName === sName && hChild.namespaceURI === hParent.namespaceURI)
}
/** Převede neprázdný desetinný údaj na číslo, jinak null. Bez vedlejších účinků. */
function decimal(sValue: string | null | undefined): number | null {
  if (!sValue || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(sValue.trim())) return null
  const nValue = Number(sValue)
  return Number.isFinite(nValue) ? nValue : null
}
/** Načte GPX XML. Vstup sXml je text, výstup seznam tras; neplatná data vyvolají Error.
 * DTD a entity zakázány, bez síťových požadavků a bez změn původního souboru.
 */
function parse(sXml: string): Track[] {
  if (typeof sXml !== 'string' || sXml.length > nMaxBytes || new TextEncoder().encode(sXml).length > nMaxBytes) throw new Error('GPX_LIMIT')
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(sXml)) throw new Error('GPX_INVALID')
  const hDoc = new DOMParser().parseFromString(sXml, 'application/xml')
  const hRoot = hDoc.documentElement
  if (hRoot.localName !== 'gpx' || !aNamespaces.includes(hRoot.namespaceURI || '') || hDoc.getElementsByTagNameNS('*', 'parsererror').length) throw new Error('GPX_INVALID')
  const aTracks: Track[] = []
  let nCount = 0
  for (const hTrack of [...children(hRoot, 'trk'), ...children(hRoot, 'rte')]) {
    const aSegments: TrackPoint[][] = []
    const bRoute = hTrack.localName === 'rte'
    for (const hSegment of bRoute ? [hTrack] : children(hTrack, 'trkseg')) {
      const aPoints: TrackPoint[] = []
      for (const hPoint of children(hSegment, bRoute ? 'rtept' : 'trkpt')) {
        if (++nCount > nMaxPoints) throw new Error('GPX_LIMIT')
        const nLat = decimal(hPoint.getAttribute('lat')), nLon = decimal(hPoint.getAttribute('lon'))
        if (nLat === null || nLon === null || Math.abs(nLat) > 90 || Math.abs(nLon) > 180) throw new Error('GPX_INVALID')
        const nEle = decimal(children(hPoint, 'ele')[0]?.textContent)
        const sTime = children(hPoint, 'time')[0]?.textContent?.trim() || ''
        const nTime = /T.*(?:Z|[+-]\d\d:\d\d)$/.test(sTime) ? Date.parse(sTime) : NaN
        aPoints.push({lat:nLat, lon:nLon, ele:nEle, time:Number.isFinite(nTime) ? nTime : null})
      }
      if (aPoints.length) aSegments.push(aPoints)
    }
    if (aSegments.length) aTracks.push({name:(children(hTrack, 'name')[0]?.textContent || '').trim().slice(0,200), segments:aSegments})
  }
  if (!aTracks.length) throw new Error('GPX_EMPTY')
  return aTracks
}
/** Vzdálenost dvou WGS84 bodů v metrech (sférická aproximace). Bez vedlejších účinků. */
function distance(oA: TrackPoint, oB: TrackPoint): number {
  const nRad = Math.PI / 180
  const nH = Math.sin((oB.lat-oA.lat)*nRad/2)**2 + Math.cos(oA.lat*nRad)*Math.cos(oB.lat*nRad)*Math.sin((oB.lon-oA.lon)*nRad/2)**2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(Math.max(0, Math.min(1,nH))))
}
/** Vypočítá statistiky a profil po segmentech; nepřemosťuje mezery ani nedoplňuje chybějící údaje.
 * Výška a čas jsou null, pokud není dostatek dat. Čas = součet nezáporných intervalů uvnitř segmentů.
 * Bez vedlejších účinků, složitost O(n). */
function analyze(oTrack: Track) {
  let nDistance=0, nGain=0, nLoss=0, nDuration=0, nElevationPairs=0, nTimePairs=0, nCount=0
  let nMin: number | null=null, nMax: number | null=null
  const aProfile: ProfilePoint[]=[]
  for (const [nSegment,aPoints] of oTrack.segments.entries()) {
    let oPrevious: TrackPoint | undefined
    for (const oPoint of aPoints) {
      nCount++
      if (oPoint.ele !== null) { nMin=nMin===null?oPoint.ele:Math.min(nMin,oPoint.ele); nMax=nMax===null?oPoint.ele:Math.max(nMax,oPoint.ele) }
      if (oPrevious) {
        nDistance+=distance(oPrevious,oPoint)
        if (oPrevious.ele!==null && oPoint.ele!==null) {const nDiff=oPoint.ele-oPrevious.ele; nGain+=Math.max(0,nDiff); nLoss+=Math.max(0,-nDiff); nElevationPairs++}
        if (oPrevious.time!==null && oPoint.time!==null && oPoint.time>=oPrevious.time) {nDuration+=(oPoint.time-oPrevious.time)/1000; nTimePairs++}
      }
      aProfile.push({distance:nDistance,point:oPoint,segment:nSegment})
      oPrevious=oPoint
    }
  }
  return {distance:nDistance,gain:nElevationPairs?nGain:null,loss:nElevationPairs?nLoss:null,min:nMin,max:nMax,duration:nTimePairs?nDuration:null,count:nCount,profile:aProfile}
}
/** Vzorkuje segment pro náhled s omezením počtu bodů; zachová krajní body.
 * aPoints je původní segment, nLimit maximální počet bodů (nejméně 2).
 * Vrací nové pole odkazů, nemění originální data. */
function sample<T>(aPoints: readonly T[], nLimit: number): T[] {
  const nSize=Math.max(2,Math.floor(nLimit))
  if (!Number.isFinite(nSize)) throw new Error('GPX_LIMIT')
  if (aPoints.length<=nSize) return Array.from(aPoints)
  const aResult:T[]=[]
  for(let nIndex=0;nIndex<nSize;nIndex++) aResult.push(aPoints[Math.round(nIndex*(aPoints.length-1)/(nSize-1))]!)
  return aResult
}
/** FIT pole v lokální definici; n = číslo, a = pole, o = objekt, b = příznak, s = řetězec. */
interface FitField { id: number; size: number; type: number }
interface FitDefinition { global: number; little: boolean; fields: FitField[]; developerBytes: number }
/** Vypočítá CRC16 FIT (polynom 0xA001) nad zadaným rozsahem. Bez vedlejších účinků. */
function fitCrc(aBytes: Uint8Array, nStart: number, nEnd: number): number {
  let nCrc=0
  for(let nIndex=nStart;nIndex<nEnd;nIndex++) {
    nCrc^=aBytes[nIndex]!
    for(let nBit=0;nBit<8;nBit++) nCrc=(nCrc>>>1)^((nCrc&1)?0xa001:0)
  }
  return nCrc
}
/** Čte skalární celočíselné FIT pole, respektuje endian a chybějící hodnoty.
 * Neznámé typy a pole s více prvky ignoruje; vstupní data nemění. */
function fitScalar(oView: DataView,nOffset:number,oField:FitField,bLittle:boolean):number|null {
  const nType=oField.type&31,nSize=oField.size
  let nValue:number
  switch(nType){
    case 0: case 2: case 10: if(nSize!==1)return null;nValue=oView.getUint8(nOffset);return nValue===(nType===10?0:255)?null:nValue
    case 1: if(nSize!==1)return null;nValue=oView.getInt8(nOffset);return nValue===127?null:nValue
    case 3: if(nSize!==2)return null;nValue=oView.getInt16(nOffset,bLittle);return nValue===32767?null:nValue
    case 4: case 11: if(nSize!==2)return null;nValue=oView.getUint16(nOffset,bLittle);return nValue===(nType===11?0:65535)?null:nValue
    case 5: if(nSize!==4)return null;nValue=oView.getInt32(nOffset,bLittle);return nValue===2147483647?null:nValue
    case 6: case 12: if(nSize!==4)return null;nValue=oView.getUint32(nOffset,bLittle);return nValue===(nType===12?0:4294967295)?null:nValue
    default:return null
  }
}
/** Vrátí pouze konečné nezáporné číslo souhrnu; chybějící či záporné odmítne. Bez I/O. */
function nonnegative(nValue:number|undefined):number|null {return nValue!==undefined&&Number.isFinite(nValue)&&nValue>=0?nValue:null}
/** Samostatný dekodér FIT activity/course dle veřejné specifikace Garmin FIT.
 * Přijímá ArrayBuffer, vrací GPS segmenty a dostupné nativní sportovní údaje.
 * Ověřuje signaturu, velikost, CRC, lokální definice a hranice; cizí pole přeskakuje.
 * Chybné soubory odmítá; výjimka: přesný příznak 0xfffffff0 s platným CRC
 * 14b hlavičky, File ID Activity a úplnými záznamy až do EOF. Výsledek recovered
 * označuje neověřitelný obsah bez závěrečného CRC. Nepřepisuje originál.
 * Podporuje jednu FIT datovou část, oba endian režimy a komprimované časové značky.
 */
function parseFit(oBuffer:ArrayBuffer):Track[] {
  if(oBuffer.byteLength>nMaxBytes)throw new Error('GPX_LIMIT')
  const aBytes=new Uint8Array(oBuffer),oView=new DataView(oBuffer)
  if(aBytes.length===0)throw new Error('FIT_EMPTY_FILE')
  if(aBytes.length<14)throw new Error('FIT_INVALID')
  const nHeader=aBytes[0]!,nSize=oView.getUint32(4,true)
  if(![12,14].includes(nHeader)||nSize===0||String.fromCharCode(...aBytes.subarray(8,12))!=='.FIT')throw new Error('FIT_INVALID')
  const bRecovered=nHeader===14&&nSize===0xfffffff0
  const nHeaderCrc=nHeader===14?oView.getUint16(12,true):0
  if((bRecovered||nHeaderCrc!==0)&&fitCrc(aBytes,0,12)!==nHeaderCrc)throw new Error('FIT_INVALID')
  const nEnd=bRecovered?aBytes.length:nHeader+nSize
  if(!bRecovered&&(nEnd+2!==aBytes.length||fitCrc(aBytes,0,nEnd)!==oView.getUint16(nEnd,true)))throw new Error('FIT_INVALID')
  const aDefinitions:(FitDefinition|undefined)[]=new Array(16),aSegments:TrackPoint[][]=[]
  const aSamples:TrackSample[]=[]
  let oSummary:TrackSummary|undefined,nSessions=0
  let bTimerBreak=false,bTimerPaused=false
  let aPoints:TrackPoint[]=[],nOffset=nHeader,nLastTime:number|null=null,nCount=0,nRecords=0,bActivity=false
  /** Zajistí dostupnost nLength bajtů před čtením. Vyvolá FIT_INVALID při překročení hranice. */
  function requireBytes(nLength:number):void {if(nOffset+nLength>nEnd)throw new Error('FIT_INVALID')}
  /** Čte jeden bajt a posune kurzor, po kontrole hranic. */
  function byte():number {requireBytes(1);return aBytes[nOffset++]!}
  /** Uzavře GPS segment při chybějící poloze nebo události pauzy. */
  function closeSegment():void {if(aPoints.length)aSegments.push(aPoints);aPoints=[]}
  while(nOffset<nEnd){
    const nRecord=byte(),bCompressed=!!(nRecord&128),nLocal=bCompressed?(nRecord>>>5)&3:nRecord&15
    if(!bCompressed&&(nRecord&64)){
      byte();const nArch=byte();if(nArch>1)throw new Error('FIT_INVALID');const bLittle=nArch===0
      requireBytes(2);const nGlobal=oView.getUint16(nOffset,bLittle);nOffset+=2
      const nFields=byte(),aFields:FitField[]=[];let nDeveloperBytes=0
      for(let nIndex=0;nIndex<nFields;nIndex++){const nId=byte(),nLength=byte(),nType=byte();if(!nLength)throw new Error('FIT_INVALID');aFields.push({id:nId,size:nLength,type:nType})}
      if(nRecord&32){const nFields=byte();for(let nIndex=0;nIndex<nFields;nIndex++){byte();nDeveloperBytes+=byte();byte()}}
      aDefinitions[nLocal]={global:nGlobal,little:bLittle,fields:aFields,developerBytes:nDeveloperBytes};continue
    }
    const oDef=aDefinitions[nLocal];if(!oDef)throw new Error('FIT_INVALID')
    if(++nRecords>500000)throw new Error('GPX_LIMIT')
    const oValues=new Map<number,number>()
    if(bCompressed){
      if(nLastTime===null||oDef.fields[0]?.id!==253||oDef.fields[0].size!==4)throw new Error('FIT_INVALID')
      const nLow=nRecord&31,nPreviousLow:number=nLastTime%32
      nLastTime=nLastTime-nPreviousLow+nLow+(nLow<nPreviousLow?32:0);oValues.set(253,nLastTime)
    }
    for(const [nIndex,oField] of oDef.fields.entries()){
      if(bCompressed&&nIndex===0)continue
      requireBytes(oField.size);const nValue=fitScalar(oView,nOffset,oField,oDef.little);nOffset+=oField.size
      if(nValue!==null)oValues.set(oField.id,nValue)
    }
    requireBytes(oDef.developerBytes);nOffset+=oDef.developerBytes
    const nTime=oValues.get(253);if(nTime!==undefined)nLastTime=nTime
    if(oDef.global===0&&nRecords===1&&oValues.get(0)===4)bActivity=true
    if(oDef.global===21&&oValues.get(0)===0){
      const nEventType=oValues.get(1)??-1
      if([1,4,8,9].includes(nEventType)){closeSegment();bTimerPaused=true;bTimerBreak=true}
      else if(nEventType===0&&bTimerPaused){bTimerPaused=false;bTimerBreak=true}
      continue
    }
    // FIT Profile session (18): start_time 2, total_elapsed_time 7,
    // total_timer_time 8, total_distance 9, total_calories 11, ascent 22, descent 23.
    // Více session se záměrně neslučuje bez znalosti jejich rozsahu.
    if(oDef.global===18){
      nSessions++
      const nStart=oValues.get(2),nElapsed=oValues.get(7),nTimer=oValues.get(8),nDistance=oValues.get(9)
      oSummary={start:nStart===undefined||nStart<0?null:(nStart+631065600)*1000,
        duration:nTimer===undefined||nTimer<0||(nElapsed!==undefined&&nTimer>nElapsed)?null:nTimer/1000,
        elapsed:nElapsed===undefined||nElapsed<0?null:nElapsed/1000,
        distance:nDistance===undefined||nDistance<0?null:nDistance/100,
        gain:nonnegative(oValues.get(22)),loss:nonnegative(oValues.get(23)),calories:nonnegative(oValues.get(11))}
      const oSensors:TrackSensorSummary={}
      // FIT session fields: enhanced speed preferred; legacy speed scale 1000.
      const aSensorFields:[keyof TrackSensorSummary,number|undefined,number,boolean][]=[
        ['avgSpeed',oValues.get(124)??oValues.get(14),1000,false],['maxSpeed',oValues.get(125)??oValues.get(15),1000,false],
        ['avgTemperature',oValues.get(57),1,true],['maxTemperature',oValues.get(58),1,true],['minTemperature',oValues.get(150),1,true],
        ['avgHeartRate',oValues.get(16),1,false],['maxHeartRate',oValues.get(17),1,false],['minHeartRate',oValues.get(64),1,false],
        ['avgCadence',oValues.get(18),1,false],['maxCadence',oValues.get(19),1,false],['avgPower',oValues.get(20),1,false],['maxPower',oValues.get(21),1,false]]
      for(const [sKey,nRaw,nScale,bSigned] of aSensorFields)if(nRaw!==undefined&&Number.isFinite(nRaw)&&(bSigned||nRaw>=0))oSensors[sKey]=nRaw/nScale
      if(Object.keys(oSensors).length)oSummary.sensors=oSensors
      continue
    }
    if(oDef.global!==20)continue
    if(aSamples.length>=nMaxPoints)throw new Error('GPX_LIMIT')
    const nLat=oValues.get(0),nLon=oValues.get(1)
    const bLocation=nLat!==undefined&&nLon!==undefined&&Math.abs(nLat*180/2147483648)<=90&&Math.abs(nLon*180/2147483648)<=180
    const nEle=oValues.get(78)??oValues.get(2),nSpeed=oValues.get(73)??oValues.get(6),nDistance=oValues.get(5)
    const oSample:TrackSample={lat:bLocation?nLat!*180/2147483648:null,lon:bLocation?nLon!*180/2147483648:null,ele:nEle===undefined?null:nEle/5-500,time:nTime===undefined?null:(nTime+631065600)*1000,
      speed:nSpeed===undefined?null:nSpeed/1000,heartRate:oValues.get(3)??null,cadence:oValues.get(4)??null,power:oValues.get(7)??null,temperature:oValues.get(13)??null,recordedDistance:nDistance===undefined?null:nDistance/100}
    if(bTimerBreak&&aSamples.length)oSample.timerBreakBefore=true
    bTimerBreak=false
    aSamples.push(oSample)
    if(!bLocation){closeSegment();continue}
    nCount++
    aPoints.push(oSample as TrackPoint)
  }
  closeSegment();if(!aSegments.length)throw new Error('FIT_EMPTY')
  if(bRecovered&&(!bActivity||nCount<2))throw new Error('FIT_INVALID')
  return [{name:'',segments:aSegments,samples:aSamples,...(bRecovered?{recovered:true as const}:nSessions===1&&oSummary?{summary:oSummary}:{})}]
}
/** Vybere dekodér podle přípony, ověří obsah a vrátí společný formát GPS tras.
 * Přijímá Blob/File a název; žádný síťový přístup, neznámou příponu odmítá. */
async function parseFile(oFile:Blob,sName:string):Promise<Track[]> {
  if(oFile.size>nMaxBytes)throw new Error('GPX_LIMIT')
  const sExt=sName.split('.').pop()?.toLowerCase()
  if(sExt==='fit')return parseFit(await oFile.arrayBuffer())
  if(sExt==='gpx')return parse(await oFile.text())
  throw new Error('TRACK_FORMAT')
}

/** Položka archivu: bezpečný relativní název a původní data, nebo kód chyby členu. */
export interface TrackArchiveEntry { name: string; file?: File; error?: string }
interface ZipMember { name: string; offset: number; packed: number; size: number; crc: number; method: number }
const nMaxArchiveBytes = 32 * 1024 * 1024
const nMaxArchiveExpanded = 24 * 1024 * 1024
/** Vypočítá ZIP CRC32 z pole bajtů; vrací unsigned 32bit číslo, bez I/O. */
function zipCrc(aBytes: Uint8Array): number {
  const aTable = new Uint32Array(256)
  for (let nIndex = 0; nIndex < 256; nIndex++) {
    let nValue = nIndex
    for (let nBit = 0; nBit < 8; nBit++) nValue = (nValue >>> 1) ^ ((nValue & 1) ? 0xedb88320 : 0)
    aTable[nIndex] = nValue
  }
  let nCrc = 0xffffffff
  for (const nByte of aBytes) nCrc = (nCrc >>> 8) ^ aTable[(nCrc ^ nByte) & 255]!
  return (nCrc ^ 0xffffffff) >>> 0
}
/** Ověří centrální a lokální hlavičky ZIP, rozpočty a relativní cesty.
 * Vstup: celý omezený archiv; výstup: popisy GPX/FIT členů. Bez extrakce a I/O.
 * ZIP64, více disků, šifrování vybraných členů a překrývající se data odmítá.
 */
function zipMembers(oBuffer: ArrayBuffer): ZipMember[] {
  const oView = new DataView(oBuffer), aBytes = new Uint8Array(oBuffer), nLength = aBytes.length
  if (nLength < 22) throw new Error('ZIP_INVALID')
  let nEnd = nLength - 22
  while (nEnd >= Math.max(0, nLength - 65557)) {
    if (oView.getUint32(nEnd, true) === 0x06054b50 && nEnd + 22 + oView.getUint16(nEnd + 20, true) === nLength) break
    nEnd--
  }
  if (nEnd < Math.max(0, nLength - 65557)) throw new Error('ZIP_INVALID')
  const nCount = oView.getUint16(nEnd + 10, true), nCentral = oView.getUint32(nEnd + 16, true), nCentralSize = oView.getUint32(nEnd + 12, true)
  if (oView.getUint16(nEnd + 4, true) || oView.getUint16(nEnd + 6, true) || oView.getUint16(nEnd + 8, true) !== nCount || nCentral + nCentralSize !== nEnd) throw new Error('ZIP_INVALID')
  if (nCount > 512) throw new Error('ZIP_LIMIT')
  const aMembers: ZipMember[] = [], aRanges: [number, number][] = [], oNames = new Set<string>()
  let nPos = nCentral, nExpanded = 0
  for (let nIndex = 0; nIndex < nCount; nIndex++) {
    if (nPos + 46 > nEnd || oView.getUint32(nPos, true) !== 0x02014b50) throw new Error('ZIP_INVALID')
    const nFlags = oView.getUint16(nPos + 8, true), nMethod = oView.getUint16(nPos + 10, true), nCrc = oView.getUint32(nPos + 16, true)
    const nPacked = oView.getUint32(nPos + 20, true), nSize = oView.getUint32(nPos + 24, true), nName = oView.getUint16(nPos + 28, true)
    const nNext = nPos + 46 + nName + oView.getUint16(nPos + 30, true) + oView.getUint16(nPos + 32, true), nLocal = oView.getUint32(nPos + 42, true)
    if (nNext > nEnd || !nName || nName > 4096 || oView.getUint16(nPos + 34, true) || nLocal + 30 > nCentral || nPacked === 0xffffffff || nSize === 0xffffffff) throw new Error('ZIP_INVALID')
    const aName = aBytes.subarray(nPos + 46, nPos + 46 + nName)
    // Pro běžná ASCII a UTF-8 jména; starší kódování se zobrazí náhradními znaky.
    const sName = new TextDecoder().decode(aName).replace(/\\/g, '/')
    if (sName.startsWith('/') || /^[a-z]:/i.test(sName) || /[\x00-\x1f\x7f]/.test(sName) || sName.split('/').some(sPart => sPart === '..')) throw new Error('ZIP_INVALID')
    const nMode = oView.getUint32(nPos + 38, true) >>> 16
    if (oView.getUint32(nLocal, true) !== 0x04034b50 || oView.getUint16(nLocal + 6, true) !== nFlags || oView.getUint16(nLocal + 8, true) !== nMethod || oView.getUint16(nLocal + 26, true) !== nName) throw new Error('ZIP_INVALID')
    const nData = nLocal + 30 + nName + oView.getUint16(nLocal + 28, true)
    if (nData + nPacked > nCentral || !aName.every((nByte, nOffset) => nByte === aBytes[nLocal + 30 + nOffset])) throw new Error('ZIP_INVALID')
    if (!(nFlags & 8) && (oView.getUint32(nLocal + 14, true) !== nCrc || oView.getUint32(nLocal + 18, true) !== nPacked || oView.getUint32(nLocal + 22, true) !== nSize)) throw new Error('ZIP_INVALID')
    aRanges.push([nLocal, nData + nPacked]); nPos = nNext
    if (!/\.(gpx|fit)$/i.test(sName) || sName.split('/').some(sPart => sPart === '__MACOSX' || sPart.startsWith('._'))) continue
    if ((nMode & 0xf000) === 0xa000 || (nFlags & 0x2041) || ![0, 8].includes(nMethod)) throw new Error('ZIP_UNSUPPORTED')
    if (oNames.has(sName)) throw new Error('ZIP_INVALID')
    oNames.add(sName); nExpanded += nSize
    if (nSize > nMaxBytes || nExpanded > nMaxArchiveExpanded || aMembers.length >= 64) throw new Error('ZIP_LIMIT')
    aMembers.push({name:sName, offset:nData, packed:nPacked, size:nSize, crc:nCrc, method:nMethod})
  }
  if (nPos !== nEnd) throw new Error('ZIP_INVALID')
  aRanges.sort((aLeft, aRight) => aLeft[0] - aRight[0])
  for (let nIndex = 1; nIndex < aRanges.length; nIndex++) if (aRanges[nIndex]![0] < aRanges[nIndex - 1]![1]) throw new Error('ZIP_INVALID')
  if (!aMembers.length) throw new Error('ZIP_EMPTY')
  return aMembers
}
/** Rozbalí jeden člen ZIP do předem omezeného bufferu, ověří délku i CRC32.
 * Vstup: archiv a popis členu; výstup: původní bajty. Používá lokální browser stream.
 */
async function zipExtract(oBuffer: ArrayBuffer, oMember: ZipMember): Promise<Uint8Array<ArrayBuffer>> {
  const aPacked = new Uint8Array(oBuffer, oMember.offset, oMember.packed), aResult = new Uint8Array(oMember.size)
  if (oMember.method === 0) {
    if (aPacked.length !== aResult.length) throw new Error('ZIP_INVALID')
    aResult.set(aPacked)
  } else {
    let oStream: DecompressionStream
    try { oStream = new DecompressionStream('deflate-raw') } catch { throw new Error('ZIP_UNSUPPORTED') }
    const oReader = new Blob([aPacked]).stream().pipeThrough(oStream).getReader()
    let nWritten = 0
    try {
      while (true) {
        const oChunk = await oReader.read()
        if (oChunk.done) break
        if (nWritten + oChunk.value.length > aResult.length) throw new Error('ZIP_INVALID')
        aResult.set(oChunk.value, nWritten); nWritten += oChunk.value.length
      }
      if (nWritten !== aResult.length) throw new Error('ZIP_INVALID')
    } finally { await oReader.cancel().catch(() => undefined); oReader.releaseLock() }
  }
  if (zipCrc(aResult) !== oMember.crc) throw new Error('ZIP_INVALID')
  return aResult
}
/** Postupně vrací GPX/FIT členy ZIP archivu nebo chybu konkrétního členu.
 * Vstup Blob, maximálně 32 MiB; výstup async iterátor. Data zůstávají v prohlížeči.
 * Nečte vnořené ZIP, ostatní přípony ignoruje, při chybě struktury odmítne celý archiv.
 */
async function* archiveFiles(oFile: Blob): AsyncGenerator<TrackArchiveEntry> {
  if (oFile.size > nMaxArchiveBytes) throw new Error('ZIP_LIMIT')
  const oBuffer = await oFile.arrayBuffer(), aMembers = zipMembers(oBuffer)
  for (const oMember of aMembers) {
    let oEntry: TrackArchiveEntry
    try {
      const aData = await zipExtract(oBuffer, oMember)
      oEntry = {name:oMember.name, file:new File([aData], oMember.name.split('/').pop()!)}
    } catch (oError) { oEntry = {name:oMember.name, error:oError instanceof Error && oError.message === 'ZIP_UNSUPPORTED' ? 'ZIP_UNSUPPORTED' : 'ZIP_INVALID'} }
    yield oEntry
  }
}

/** 2026-12-06 / 0.31.6: nezávislá korekce nadmořské výšky.
 * Předpony: o objekt, a pole, n číslo, s řetězec, fn funkce.
 * Vstup: originální trasa a asynchronní poskytovatel výšek v dávkách.
 * Výstup: oddělený model, metriky a přístup k výšce bodu; originál se nemění.
 * Chybějící GPS zůstává null, mezi segmenty se převýšení nesčítá.
 * Při nedostupném bodu nebo překročení limitu se korekce celá odmítne. */
async function correctElevation(oTrack: Track, fnLookup: (aPositions: [number,number][]) => Promise<number[]>) {
  /** Klíč souřadnic se shoduje s přesností dotazu na poskytovatele. */
  function key(oPoint: TrackSample): string | null {
    return oPoint.lat!==null && oPoint.lon!==null && Number.isFinite(oPoint.lat) && Number.isFinite(oPoint.lon) ? oPoint.lat.toFixed(7)+','+oPoint.lon.toFixed(7):null
  }
  const oPositions=new Map<string,[number,number]>()
  for(const aSegment of oTrack.segments) for(const oPoint of aSegment) {const sKey=key(oPoint);if(sKey!==null)oPositions.set(sKey,[oPoint.lat,oPoint.lon])}
  if(!oPositions.size||oPositions.size>8192)throw new Error('ELEVATION_LIMIT')
  const aKeys=[...oPositions.keys()],aPositions=[...oPositions.values()],oHeights=new Map<string,number>()
  for(let nStart=0;nStart<aPositions.length;nStart+=128){
    const aBatch=aPositions.slice(nStart,nStart+128),aResult=await fnLookup(aBatch)
    if(!Array.isArray(aResult)||aResult.length!==aBatch.length||aResult.some(nValue=>!Number.isFinite(nValue)||nValue< -12000||nValue>10000))throw new Error('ELEVATION_INVALID')
    aResult.forEach((nValue,nIndex)=>oHeights.set(aKeys[nStart+nIndex]!,nValue))
  }
  /** Vrátí modelovou výšku GPS bodu; vzorek bez polohy nemá modelovou výšku. */
  function elevationAt(oPoint:TrackSample):number|null {const sKey=key(oPoint);return sKey===null?null:oHeights.get(sKey)??null}
  const oStats=analyze({...oTrack,segments:oTrack.segments.map(aSegment=>aSegment.map(oPoint=>({...oPoint,ele:elevationAt(oPoint)})))})
  return {elevationAt,gain:oStats.gain,loss:oStats.loss,min:oStats.min,max:oStats.max}
}

export const tracks=Object.freeze({parse,parseFit,parseFile,archiveFiles,distance,analyze,sample,correctElevation,maxBytes:nMaxBytes,maxPoints:nMaxPoints})
