import { useEditor, projectDuration } from '../store';
import { fmtTime } from '../lib/format';
import * as I from './Icons';

/** Floating transport under the stage: jog, play, timecode, loop. */
export function Transport() {
  const time = useEditor((s) => s.time);
  const playing = useEditor((s) => s.playing);
  const loop = useEditor((s) => s.loop);
  const dur = useEditor((s) => projectDuration(s.project));
  const s = useEditor.getState();
  const [main, frac] = fmtTime(time).split('.');
  return (
    <div className="transport">
      <div className="tp-tc"><b>{main}</b>{frac !== undefined && <small>.{frac}</small>}<span>/ {fmtTime(dur)}</span></div>
      <div className="tp-btns">
        <button className="tp" title="Go to start (Home)" onClick={() => s.setTime(0)}><I.SkipStart size={16} /></button>
        <button className="tp" title="Back one frame (←)" onClick={() => s.setTime(Math.max(0, time - 1 / 30))}><I.FrameBack size={16} /></button>
        <button className={'tp big' + (playing ? ' on' : '')} title={playing ? 'Pause (Space)' : 'Play (Space)'} disabled={!dur} onClick={() => s.setPlaying(!playing)}>
          {playing ? <I.Pause size={20} /> : <I.Play size={20} />}
        </button>
        <button className="tp" title="Forward one frame (→)" onClick={() => s.setTime(Math.min(dur, time + 1 / 30))}><I.FrameFwd size={16} /></button>
        <button className="tp" title="Go to end" onClick={() => s.setTime(dur)}><I.SkipEnd size={16} /></button>
      </div>
      <div className="tp-right">
        <button className={'tp' + (loop ? ' on' : '')} title={loop ? 'Loop on' : 'Loop off'} onClick={() => s.setLoop(!loop)}><I.Loop size={16} /></button>
        <div className="tp-prog"><div style={{ width: dur ? (time / dur) * 100 + '%' : 0 }} /></div>
      </div>
    </div>
  );
}
