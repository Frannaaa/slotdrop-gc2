import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import * as policy from '../public/js/owner-policy.js';
import { practiceChoiceLabel } from '../public/js/customer-common.js';

async function workspace(api) {
  const nodes = new Map();
  class Element {
    constructor() { this.value=''; this.dataset={}; this.children=[]; this.events={}; this.classList={toggle(){}}; }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children=items; }
    addEventListener(type, callback) { this.events[type]=callback; }
    focus() {}
  }
  const get = id => { if (!nodes.has(id)) nodes.set(id,new Element()); return nodes.get(id); };
  const document={getElementById:get,createElement:()=>new Element(),addEventListener(){},hidden:false};
  const source=(await readFile(new URL('../public/js/owner.js',import.meta.url),'utf8')).replace(/\r\n/g,'\n')
    .replace(/^import[\s\S]*?from "\.\/owner-policy\.js";\n/,'')
    .replace(/^import \{ api \} from "\.\/api\.js";\n/m,'')
    .replace(/^import \{ practiceChoiceLabel \} from "\.\/customer-common\.js";\n/m,'')
    .replace(/reset\(\);\nload\(\);\s*$/,'');
  const context={document,...policy,practiceChoiceLabel,Intl,Date,setInterval(){},api};
  runInNewContext(source+'\nloaded=true;',context);
  return {get,click:id=>get(id).events.click(),context};
}
const preview={bookingIds:['12345678-0000-4000-8000-000000000001'],holdIds:[],bookedSeats:2,heldSeats:0,hasMore:false};

test('refreshing a practice editor never replaces its no-cutoff explanation with a dated-session default', async () => {
  const w=await workspace(async()=>null);
  runInNewContext('editingSnapshot={startsAt:null}; defaultCutoff();',w.context);
  assert.equal(w.get('cutoff-hint').textContent,'Practice booking · No booking cutoff.');
});

test('an uncertain reset retry sends the original preview once more and never previews later bookings automatically', async () => {
  const requests=[];
  let fail=true;
  const w=await workspace(async(path,options)=>{
    requests.push({path,body:options?.body});
    if(path==='/api/owner/reset-bookings') {
      if(!options) return preview;
      if(fail) { fail=false; throw new Error('Could not confirm the save.'); }
      return {cancelledBookings:0,releasedHolds:0,restoredSeats:0};
    }
    if(path==='/api/owner/catalog') return {services:[],slots:[],commissionBasisPoints:1000,discoveryHours:72,demoResetEnabled:true};
    if(path==='/api/bookings') return [];
    return {bookingCount:0,platformRevenueCentavos:0,averageOrderValueCentavos:0,nearlyFullSessionCount:0};
  });
  await w.click('reset-bookings');
  assert.equal(w.get('reset-bookings-panel').hidden,false);
  assert.equal(w.get('confirm-reset-bookings').disabled,false);
  await w.click('confirm-reset-bookings');
  assert.match(w.get('reset-bookings-message').textContent,/later bookings will be kept/);
  assert.equal(w.get('reset-bookings-panel').hidden,false);
  assert.equal(w.get('confirm-reset-bookings').disabled,false);
  await w.click('confirm-reset-bookings');
  const resets=requests.filter(row=>row.path==='/api/owner/reset-bookings');
  assert.equal(resets.length,3);
  assert.equal(resets[1].body,resets[2].body);
  assert.deepEqual(JSON.parse(resets[1].body),{bookingIds:preview.bookingIds,holdIds:[],confirmation:'RESET DEMO BOOKINGS'});
  assert.equal(w.get('reset-bookings-panel').hidden,true);
  assert.match(w.get('reset-bookings-message').textContent,/Saved receipts remain/);
});

test('empty or malformed previews cannot enable reset, and cancellation sends no mutation', async () => {
  const writes=[];
  let next={bookingIds:[],holdIds:[],bookedSeats:0,heldSeats:0};
  const w=await workspace(async(_path,options)=>{if(options) writes.push(options);return next;});
  await w.click('reset-bookings');
  assert.equal(w.get('confirm-reset-bookings').disabled,true);
  assert.match(w.get('reset-bookings-message').textContent,/no bookings or active holds/);
  await w.click('cancel-reset-bookings');
  assert.equal(w.get('reset-bookings-panel').hidden,true);
  assert.equal(writes.length,0);
  next=null;
  await w.click('reset-bookings');
  assert.match(w.get('reset-bookings-message').textContent,/preview could not be read/);
  assert.equal(w.get('confirm-reset-bookings').disabled,true);
  assert.equal(w.get('refresh').disabled,false);
});
