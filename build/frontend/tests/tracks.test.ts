// @vitest-environment jsdom
/** Testy vlastního GPX parseru. Předpony o objekt, a pole, s řetězec.
 * 2026-12-06 / 0.31.0: segmenty, validace, chybějící údaje, vzorkování. */
import { describe, expect, it } from 'vitest'
import { tracks } from '../tracks'

describe('GPX tracks', () => {
  it('keeps segments separate and computes distance, elevation and time', () => {
    const [oTrack] = tracks.parse('<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Test</name><trkseg><trkpt lat="0" lon="0"><ele>100</ele><time>2026-01-01T00:00:00Z</time></trkpt><trkpt lat="0" lon="0.01"><ele>120</ele><time>2026-01-01T00:01:00Z</time></trkpt></trkseg><trkseg><trkpt lat="40" lon="30"><ele>300</ele></trkpt></trkseg></trk></gpx>')
    const oResult = tracks.analyze(oTrack!)
    expect(oResult.distance).toBeCloseTo(1111.95, 1)
    expect(oResult.gain).toBe(20)
    expect(oResult.duration).toBe(60)
    expect(oResult.profile[2]?.segment).toBe(1)
  })
  it('rejects invalid coordinates, malformed XML and DTD', () => {
    for (const sXml of ['<!DOCTYPE gpx><gpx/>','<gpx><trk>', '<gpx><rte><rtept lat="" lon="0"/></rte></gpx>','<gpx><rte><rtept lat="91" lon="0"/></rte></gpx>']) expect(() => tracks.parse(sXml)).toThrow('GPX_INVALID')
  })
  it('keeps absent values null and preserves sample endpoints', () => {
    const [oTrack] = tracks.parse('<gpx><rte><rtept lat="0" lon="179.9"/><rtept lat="0" lon="-179.9"/></rte></gpx>')
    const oResult=tracks.analyze(oTrack!)
    expect(oResult.distance).toBeCloseTo(22239,0)
    expect(oResult.duration).toBeNull()
    expect(oResult.gain).toBeNull()
    expect(tracks.sample([0,1,2,3,4],3)).toEqual([0,2,4])
  })
})
