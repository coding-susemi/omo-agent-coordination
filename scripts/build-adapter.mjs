import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// Adapter builds are confined to a disposable attempt root. Source pins and stock bytes
// live with the repository, so a vanished .omo evidence attempt cannot block a rebase.
export const attempt = process.env.COORD_ADAPTER_ATTEMPT ?? path.join(os.tmpdir(), "piomo-coord-adapter-attempt");
if (!fs.existsSync(attempt)) fs.mkdirSync(attempt, { recursive: true });
const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pinsDir = path.join(here, "qa", "fixtures", "pins");
export const bundle = process.env.COORD_STOCK_BUNDLE ?? "C:/Users/USER/.omo-stable-500/staging/memory-rollback-5.1.107-r1/package/coordination-stock-51107/omo-task.js";
export const installedBundle = "C:/Users/USER/.bun/install/global/node_modules/omo-ai/plugin/extensions/omo-task.js";

export const BASELINE = "36d98c7ab3cc07349b60adc8bc7365a85e7573653ebab574d0114c2571d53dcd";
export const BASELINE_5140 = "d41bc807b6f91768db84b7f8f76092107aebf9934888cc749174d88a1c00ac6b";
export const CARRIER = "omo.agent-coordination.native.v1";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const key = `globalThis[Symbol.for("${CARRIER}")]`;

// This carrier holds only weak engine references. Ports are keyed by their native store,
// not by a caller's task/session string. It remains inert without a subscribing mode.
const bootstrapFor = (baseline) => `
var __coordNative=${key}??={version:2,baseline_sha256:"${baseline}",
engines:new Set,links:new WeakMap,ports:new WeakMap,contexts:new WeakMap,generations:new WeakMap,
runtimeOwners:new WeakMap,
reviewExecutions:new WeakMap,
independentReview(engine,spec){const link=this.links.get(engine),normal=id=>String(id??"").replace(/^senpi:/,"");
if(!link?.active||!spec||normal(spec.parent_session_id)!==normal(engine.runtime.sessionId())||
normal(spec.root_session_id??spec.parent_session_id)!==normal(engine.ancestry?.rootSessionId??engine.runtime.sessionId()))
throw Error("INDEPENDENT_REVIEW_OWNER_MISMATCH");
this.reviewExecutions.set(spec,new WeakRef(engine.manager))},
reviewPlan(manager,spec,plan){if(this.reviewExecutions.get(spec)?.deref()!==manager)return plan;
this.reviewExecutions.delete(spec);
return{...plan,toolDenylist:[...new Set([...(plan.toolDenylist??[]),"coordination_ask","coordination_notify","__coordination_independent_review__"]) ]}},
moduleListeners:new Set,module:void 0,
terminalObservers:new WeakMap,replays:new WeakMap,
outcomePorts(ports){this.ports.set(ports.store,ports)},
moduleReady(module){this.module=module;for(const listener of this.moduleListeners)listener(module)},
engine(engine,store,pi){const ref=new WeakRef(engine);this.engines.add(ref);
const link={store,active:true};this.links.set(engine,link);
pi.on("session_start",(_event,ctx)=>{if(ref.deref()){link.active=true;this.contexts.set(ctx.sessionManager,ref)}});
pi.on("session_shutdown",()=>{link.active=false;this.engines.delete(ref)});
for(const stale of this.engines)if(!stale.deref())this.engines.delete(stale)}};
`;

export const DELTA = Object.freeze([
  {
    seam: "R6: consume an owner-registered execution policy inside the original native launch",
    before: "async#se(e,t,n,r){let i=t.maxDepth",
    after: `async#se(e,t,n,r){t=${key}.reviewPlan(this,e,t);let i=t.maxDepth`,
  },
  {
    seam: "R6: composeTaskEngine return, same engine object and store",
    before: "return t=T,{manager:T,resolveInheritedExtensions:b,lifecycle:k,",
    after: `return t=T,((__coordEngine)=>{${key}.engine(__coordEngine,v.store,e.pi);return __coordEngine})({manager:T,resolveInheritedExtensions:b,lifecycle:k,`,
  },
  {
    seam: "R6: close the exact engine return expression",
    before: "onStoreMutation:v.onMutation}}function P5(",
    after: "onStoreMutation:v.onMutation})}function P5(",
  },
  {
    seam: "R7: createOutcomeTracker receives the original manager closures",
    before: "function ZH(e){let t=function(e){",
    after: `function ZH(e){${key}.outcomePorts(e);(${key}.replays??=new WeakMap).set(e.store,(...a)=>n(...a));let t=function(e){`,
  },
  {
    seam: "R7: observe the native chosen terminal transition and preserve native failure cleanup",
    before: 'function n(t,n,r,i){try{e.store.transition(t,i)}catch(i){return Fm("senpi-task manager terminal record write failed"',
    after: `function n(t,n,r,i){let __coordAttempt=${key}.terminalObservers?.get(e.store)?.(t,n,i);try{e.store.transition(t,i)}catch(i){__coordAttempt?.failed(i);return Fm("senpi-task manager terminal record write failed"`,
  },
  {
    seam: "R7: replay-only fence in the native reducer, inside the original store record lock",
    before: 'function ey(e,t){if("cancel"===t.type',
    after: 'function ey(e,t){let __coordFence=t[Symbol.for("omo.agent-coordination.terminal-fence.v1")];if(__coordFence&&!__coordFence(e))return{applied:!1,record:e,audit:{type:"coordination_replay_fenced"}};if("cancel"===t.type',
  },
  {
    seam: "R13: awaited lazy barrel readiness, before child construction",
    before: 'function Os(){let e=As();return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,t)),e.promise}',
    after: `function Os(){let e=As();if(e.module!==void 0)${key}.moduleReady(e.module);return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,${key}.moduleReady(t),t)),e.promise}`,
  },
  {
    seam: "R8: native in-process turn factory owns the exact AgentSession parameter",
    before: "s.then(()=>{o=!1},()=>{o=!1})};return{handle:{task_id:e,sessionId:t.sessionId,",
    after: `s.then(()=>{o=!1},()=>{o=!1})};return((__coordTurn)=>{${key}.runtimeOwners.set(__coordTurn.handle,{task_id:e,runtime:new WeakRef(t)});return __coordTurn})({handle:{task_id:e,sessionId:t.sessionId,`,
  },
  {
    seam: "R8: close native in-process turn factory capture",
    before: "await hF(t))}},beginTurn:l}}async function mF(e)",
    after: "await hF(t))}},beginTurn:l})}async function mF(e)",
  },
  {
    seam: "R6/R8: preserve runtime ownership through the native managed-handle conversion",
    before: "function kW(e){return{task_id:e.task_id,kind:\"in-process\",sessionId:e.sessionId,pid:void 0,effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}}}",
    after: `function kW(e){let t={task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}};let n=${key}.runtimeOwners.get(e);return void 0!==n&&${key}.runtimeOwners.set(t,n),t}`,
  },
  {
    seam: "R8: read session identity through the original RPC client, never launcher PID metadata",
    before: "getEntries:e=>o.getEntries(e)})",
    after: 'getEntries:e=>o.getEntries(e),[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:async()=>{let e=await o.send({type:"get_state"});if(!e.success||e.command!=="get_state")throw Error("RPC_IDENTITY_UNAVAILABLE");return{session_id:e.data.sessionId}}})',
  },
  {
    seam: "R6/R8: preserve the private read-only RPC identity port on its original managed handle",
    before: "getEntries:e=>n(e)},lastAssistantText:",
    after: 'getEntries:e=>n(e)},...void 0===e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]?{}:{[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]},lastAssistantText:',
  },
]);

// 5.1.40 renames every minified identifier at these seams (P5->N5, ZH->YH, ey->ny, kW->SW,
// hF->vF, mF->gF, Fm->zm, JH->VH). Each `before` below is the same semantic site as the
// 5.1.38 entry at the same index; the enclosing expressions and the injected text are unchanged.
export const DELTA_5140 = Object.freeze([
  {
    seam: "R6: consume an owner-registered execution policy inside the original native launch",
    before: "async#se(e,t,n,r){let i=t.maxDepth",
    after: `async#se(e,t,n,r){t=${key}.reviewPlan(this,e,t);let i=t.maxDepth`,
  },
  {
    seam: "R6: composeTaskEngine return, same engine object and store",
    before: "return t=T,{manager:T,resolveInheritedExtensions:b,lifecycle:k,",
    after: `return t=T,((__coordEngine)=>{${key}.engine(__coordEngine,v.store,e.pi);return __coordEngine})({manager:T,resolveInheritedExtensions:b,lifecycle:k,`,
  },
  {
    seam: "R6: close the exact engine return expression (N5 is the 5.1.40 P5)",
    before: "onStoreMutation:v.onMutation}}function N5(",
    after: "onStoreMutation:v.onMutation})}function N5(",
  },
  {
    seam: "R7: createOutcomeTracker receives the original manager closures (YH is the 5.1.40 ZH)",
    before: "function YH(e){let t=function(e){",
    after: `function YH(e){${key}.outcomePorts(e);(${key}.replays??=new WeakMap).set(e.store,(...a)=>n(...a));let t=function(e){`,
  },
  {
    seam: "R7: observe the native chosen terminal transition and preserve native failure cleanup",
    before: 'function n(t,n,r,i){try{e.store.transition(t,i)}catch(i){return zm("senpi-task manager terminal record write failed"',
    after: `function n(t,n,r,i){let __coordAttempt=${key}.terminalObservers?.get(e.store)?.(t,n,i);try{e.store.transition(t,i)}catch(i){__coordAttempt?.failed(i);return zm("senpi-task manager terminal record write failed"`,
  },
  {
    seam: "R7: replay-only fence in the native reducer, inside the original store record lock (ny is the 5.1.40 ey)",
    before: 'function ny(e,t){if("cancel"===t.type',
    after: 'function ny(e,t){let __coordFence=t[Symbol.for("omo.agent-coordination.terminal-fence.v1")];if(__coordFence&&!__coordFence(e))return{applied:!1,record:e,audit:{type:"coordination_replay_fenced"}};if("cancel"===t.type',
  },
  {
    seam: "R13: awaited lazy barrel readiness, before child construction",
    before: 'function Os(){let e=As();return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,t)),e.promise}',
    after: `function Os(){let e=As();if(e.module!==void 0)${key}.moduleReady(e.module);return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,${key}.moduleReady(t),t)),e.promise}`,
  },
  {
    seam: "R8: native in-process turn factory owns the exact AgentSession parameter",
    before: "s.then(()=>{o=!1},()=>{o=!1})};return{handle:{task_id:e,sessionId:t.sessionId,",
    after: `s.then(()=>{o=!1},()=>{o=!1})};return((__coordTurn)=>{${key}.runtimeOwners.set(__coordTurn.handle,{task_id:e,runtime:new WeakRef(t)});return __coordTurn})({handle:{task_id:e,sessionId:t.sessionId,`,
  },
  {
    seam: "R8: close native in-process turn factory capture (gF is the 5.1.40 mF)",
    before: "await vF(t))}},beginTurn:l}}async function gF(e)",
    after: "await vF(t))}},beginTurn:l})}async function gF(e)",
  },
  {
    seam: "R6/R8: preserve runtime ownership through the native managed-handle conversion (SW is the 5.1.40 kW)",
    before: "function SW(e){return{task_id:e.task_id,kind:\"in-process\",sessionId:e.sessionId,pid:void 0,effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}}}",
    after: `function SW(e){let t={task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}};let n=${key}.runtimeOwners.get(e);return void 0!==n&&${key}.runtimeOwners.set(t,n),t}`,
  },
  {
    seam: "R8: read session identity through the original RPC client, never launcher PID metadata",
    before: "getEntries:e=>o.getEntries(e)})",
    after: 'getEntries:e=>o.getEntries(e),[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:async()=>{let e=await o.send({type:"get_state"});if(!e.success||e.command!=="get_state")throw Error("RPC_IDENTITY_UNAVAILABLE");return{session_id:e.data.sessionId}}})',
  },
  {
    seam: "R6/R8: preserve the private read-only RPC identity port on its original managed handle",
    before: "getEntries:e=>n(e)},lastAssistantText:",
    after: 'getEntries:e=>n(e)},...void 0===e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]?{}:{[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]},lastAssistantText:',
  },
]);

// A baseline is admitted only by its exact bundle digest. Unknown bytes are refused before
// any anchor is read, so a future bundle can never inherit an older baseline's anchors.

// 5.1.44 renames the minified identifiers at these seams: #se->#ae, N5->u8, YH->hK, zm->nh,
// ny->Iy, vF->yq, gF->_q, SW->XH. The remaining seams keep their 5.1.40 text.
export const BASELINE_5144 = "7dd7ef34e5aed5589ea289826e69b7c6bdde3f02c4164576f758a95d3d3e6872";
export const DELTA_5144 = Object.freeze([
  {
    seam: "R6: consume an owner-registered execution policy inside the original native launch",
    before: "async#ae(e,t,n,r){let i=t.maxDepth",
    after: `async#ae(e,t,n,r){t=${key}.reviewPlan(this,e,t);let i=t.maxDepth`,
  },
  {
    seam: "R6: composeTaskEngine return, same engine object and store",
    before: "return t=T,{manager:T,resolveInheritedExtensions:b,lifecycle:k,",
    after: `return t=T,((__coordEngine)=>{${key}.engine(__coordEngine,v.store,e.pi);return __coordEngine})({manager:T,resolveInheritedExtensions:b,lifecycle:k,`,
  },
  {
    seam: "R6: close the exact engine return expression (u8 is the 5.1.40 N5)",
    before: "onStoreMutation:v.onMutation}}function u8(",
    after: "onStoreMutation:v.onMutation})}function u8(",
  },
  {
    seam: "R7: createOutcomeTracker receives the original manager closures (hK is the 5.1.40 YH)",
    before: "function hK(e){let t=function(e){",
    after: `function hK(e){${key}.outcomePorts(e);(${key}.replays??=new WeakMap).set(e.store,(...a)=>n(...a));let t=function(e){`,
  },
  {
    seam: "R7: observe the native chosen terminal transition and preserve native failure cleanup",
    before: 'function n(t,n,r,i){try{e.store.transition(t,i)}catch(i){return nh("senpi-task manager terminal record write failed"',
    after: `function n(t,n,r,i){let __coordAttempt=${key}.terminalObservers?.get(e.store)?.(t,n,i);try{e.store.transition(t,i)}catch(i){__coordAttempt?.failed(i);return nh("senpi-task manager terminal record write failed"`,
  },
  {
    seam: "R7: replay-only fence in the native reducer, inside the original store record lock (Iy is the 5.1.40 ny)",
    before: 'function Iy(e,t){if("cancel"===t.type',
    after: 'function Iy(e,t){let __coordFence=t[Symbol.for("omo.agent-coordination.terminal-fence.v1")];if(__coordFence&&!__coordFence(e))return{applied:!1,record:e,audit:{type:"coordination_replay_fenced"}};if("cancel"===t.type',
  },
  {
    seam: "R13: awaited lazy barrel readiness, before child construction",
    before: 'function Os(){let e=As();return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,t)),e.promise}',
    after: `function Os(){let e=As();if(e.module!==void 0)${key}.moduleReady(e.module);return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,${key}.moduleReady(t),t)),e.promise}`,
  },
  {
    seam: "R8: native in-process turn factory owns the exact AgentSession parameter",
    before: "s.then(()=>{o=!1},()=>{o=!1})};return{handle:{task_id:e,sessionId:t.sessionId,",
    after: `s.then(()=>{o=!1},()=>{o=!1})};return((__coordTurn)=>{${key}.runtimeOwners.set(__coordTurn.handle,{task_id:e,runtime:new WeakRef(t)});return __coordTurn})({handle:{task_id:e,sessionId:t.sessionId,`,
  },
  {
    seam: "R8: close native in-process turn factory capture (_q is the 5.1.40 gF)",
    before: "await yq(t))}},beginTurn:l}}async function _q(e)",
    after: "await yq(t))}},beginTurn:l})}async function _q(e)",
  },
  {
    seam: "R6/R8: preserve runtime ownership through the native managed-handle conversion (XH is the 5.1.40 SW)",
    before: `function XH(e){return{task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}}}`,
    after: `function XH(e){let t={task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}};let n=${key}.runtimeOwners.get(e);return void 0!==n&&${key}.runtimeOwners.set(t,n),t}`,
  },
  {
    seam: "R8: read session identity through the original RPC client, never launcher PID metadata",
    before: "getEntries:e=>o.getEntries(e)})",
    after: 'getEntries:e=>o.getEntries(e),[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:async()=>{let e=await o.send({type:"get_state"});if(!e.success||e.command!=="get_state")throw Error("RPC_IDENTITY_UNAVAILABLE");return{session_id:e.data.sessionId}}})',
  },
  {
    seam: "R6/R8: preserve the private read-only RPC identity port on its original managed handle",
    before: "getEntries:e=>n(e)},lastAssistantText:",
    after: 'getEntries:e=>n(e)},...void 0===e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]?{}:{[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]},lastAssistantText:',
  },
]);

// 5.1.48 renames the minified identifiers at these seams:
// #ae->#_e (with admission guard), return composeTaskEngine (no t=T, different closing),
// hK->OV, nh->Kg and n->r, Iy->Aw, _q->gB and yq->vB, XH->iZ (with runPause).
// Seams R13 and R8 (rpc-identity) keep their earlier text.
export const BASELINE_5148 = "34ddbb1488aa72190d416096ef0763895c195d39b8da4cea6c12199d076d87ad";
export const BASELINE_5160 = "680aa799cfbc4adee798d3c280d8efe846a30eb9ab0313d8e8af7617126ac481";
export const DELTA_5148 = Object.freeze([
  {
    seam: "R6: consume an owner-registered execution policy inside the original native launch",
    before: "async#_e(e,t,n,r){e.admission?.assertOpen();let i=t.maxDepth",
    after: `async#_e(e,t,n,r){t=${key}.reviewPlan(this,e,t);e.admission?.assertOpen();let i=t.maxDepth`,
  },
  {
    seam: "R6: composeTaskEngine return, same engine object and store",
    before: "return{runPause:D,admissionBarrier:n,manager:T,resolveInheritedExtensions:b,lifecycle:w,",
    after: `return((__coordEngine)=>{${key}.engine(__coordEngine,v.store,e.pi);return __coordEngine})({runPause:D,admissionBarrier:n,manager:T,resolveInheritedExtensions:b,lifecycle:w,`,
  },
  {
    seam: "R6: close the exact engine return expression",
    before: "onStoreMutation:v.onMutation}}import{lstatSync as xre",
    after: "onStoreMutation:v.onMutation})}import{lstatSync as xre",
  },
  {
    seam: "R7: createOutcomeTracker receives the original manager closures (OV is the 5.1.44 hK)",
    before: "function OV(e){let t=function(e){",
    after: `function OV(e){${key}.outcomePorts(e);(${key}.replays??=new WeakMap).set(e.store,(...a)=>r(...a));let t=function(e){`,
  },
  {
    seam: "R7: observe the native chosen terminal transition and preserve native failure cleanup (Kg is the 5.1.44 nh, r is n)",
    before: 'function r(t,n,r,i){try{e.store.transition(t,i),SJ(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(i){return Kg("senpi-task manager terminal record write failed"',
    after: `function r(t,n,r,i){let __coordAttempt=${key}.terminalObservers?.get(e.store)?.(t,n,i);try{e.store.transition(t,i),SJ(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(i){__coordAttempt?.failed(i);return Kg("senpi-task manager terminal record write failed"`,
  },
  {
    seam: "R7: replay-only fence in the native reducer, inside the original store record lock (Aw is the 5.1.44 Iy)",
    before: 'function Aw(e,t){if("cancel"===t.type',
    after: 'function Aw(e,t){let __coordFence=t[Symbol.for("omo.agent-coordination.terminal-fence.v1")];if(__coordFence&&!__coordFence(e))return{applied:!1,record:e,audit:{type:"coordination_replay_fenced"}};if("cancel"===t.type',
  },
  {
    seam: "R13: awaited lazy barrel readiness, before child construction",
    before: 'function Os(){let e=As();return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,t)),e.promise}',
    after: `function Os(){let e=As();if(e.module!==void 0)${key}.moduleReady(e.module);return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,${key}.moduleReady(t),t)),e.promise}`,
  },
  {
    seam: "R8: native in-process turn factory owns the exact AgentSession parameter",
    before: "cancel:d}});return{handle:{task_id:e,sessionId:t.sessionId,",
    after: `cancel:d}});return((__coordTurn)=>{${key}.runtimeOwners.set(__coordTurn.handle,{task_id:e,runtime:new WeakRef(t)});return __coordTurn})({handle:{task_id:e,sessionId:t.sessionId,`,
  },
  {
    seam: "R8: close native in-process turn factory capture (gB is the 5.1.44 _q, vB is yq)",
    before: "await vB(t))}},beginTurn:l}}async function gB(e)",
    after: "await vB(t))}},beginTurn:l})}async function gB(e)",
  },
  {
    seam: "R6/R8: preserve runtime ownership through the native managed-handle conversion (iZ is the 5.1.44 XH)",
    before: `function iZ(e){return{task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}}}`,
    after: `function iZ(e){let t={task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:t=>e.steer(t),followUp:t=>e.followUp(t),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}};let n=${key}.runtimeOwners.get(e);return void 0!==n&&${key}.runtimeOwners.set(t,n),t}`,
  },
  {
    seam: "R8: read session identity through the original RPC client, never launcher PID metadata",
    before: "getEntries:e=>o.getEntries(e)})",
    after: 'getEntries:e=>o.getEntries(e),[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:async()=>{let e=await o.send({type:"get_state"});if(!e.success||e.command!=="get_state")throw Error("RPC_IDENTITY_UNAVAILABLE");return{session_id:e.data.sessionId}}})',
  },
  {
    seam: "R6/R8: preserve the private read-only RPC identity port on its original managed handle",
    before: "getEntries:e=>n(e)},lastAssistantText:",
    after: 'getEntries:e=>n(e)},...void 0===e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]?{}:{[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]},lastAssistantText:',
  },
]);

export const DELTA_5160 = Object.freeze([
  {
    seam: "R6: consume an owner-registered execution policy inside the original native launch",
    before: "async#ve(e,t,n,r){e.admission?.assertOpen();let i=t.maxDepth??this.#M.config.max_depth",
    after: `async#ve(e,t,n,r){t=${key}.reviewPlan(this,e,t);e.admission?.assertOpen();let i=t.maxDepth??this.#M.config.max_depth`,
  },
  {
    seam: "R6: composeTaskEngine return, same engine object and store",
    before: "return{runPause:D,admissionBarrier:n,manager:T,resolveInheritedExtensions:b,lifecycle:w,",
    after: `return((__coordEngine)=>{${key}.engine(__coordEngine,v.store,e.pi);return __coordEngine})({runPause:D,admissionBarrier:n,manager:T,resolveInheritedExtensions:b,lifecycle:w,`,
  },
  {
    seam: "R6: close the exact engine return expression (Die is the 5.1.48 xre)",
    before: "onStoreMutation:v.onMutation}}import{lstatSync as Die",
    after: `onStoreMutation:v.onMutation})}import{lstatSync as Die`,
  },
  {
    seam: "R7: outcome ports + terminal observation at the original tracker closure (r is the 5.1.48 tracker terminal writer)",
    before: "function r(t,n,r,i){try{e.store.transition(t,i),kZ(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(i){return Av(\"senpi-task manager terminal record write failed\"",
    after: `${key}.outcomePorts(e);(${key}.replays??=new WeakMap).set(e.store,(...a)=>r(...a));function r(t,n,r,i){let __coordAttempt=${key}.terminalObservers?.get(e.store)?.(t,n,i);try{e.store.transition(t,i),kZ(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(i){__coordAttempt?.failed(i);return Av("senpi-task manager terminal record write failed"`,
  },
  {
    seam: "R7: replay-only fence in the native reducer, inside the original store record lock (Bw is the 5.1.44 Iy)",
    before: "function Bw(e,t){if(\"cancel\"===t.type",
    after: `function Bw(e,t){let __coordFence=t[Symbol.for("omo.agent-coordination.terminal-fence.v1")];if(__coordFence&&!__coordFence(e))return{applied:!1,record:e,audit:{type:"coordination_replay_fenced"}};if("cancel"===t.type`,
  },
  {
    seam: "R13: awaited lazy barrel readiness, before child construction",
    before: "function Os(){let e=As();return e.promise??=import(\"@code-yeongyu/senpi\").then(t=>(e.module=t,t)),e.promise}",
    after: `function Os(){let e=As();if(e.module!==void 0)${key}.moduleReady(e.module);return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,${key}.moduleReady(t),t)),e.promise}`,
  },
  {
    seam: "R8: native in-process turn factory owns the exact AgentSession parameter",
    before: "cancel:d}});return{handle:{task_id:e,sessionId:t.sessionId,",
    after: `cancel:d}});return((__coordTurn)=>{${key}.runtimeOwners.set(__coordTurn.handle,{task_id:e,runtime:new WeakRef(t)});return __coordTurn})({handle:{task_id:e,sessionId:t.sessionId,`,
  },
  {
    seam: "R8: close native in-process turn factory capture (FB is the 5.1.48 gB, zB is vB)",
    before: "await zB(t))}},beginTurn:l}}async function FB(e)",
    after: `await zB(t))}},beginTurn:l})}async function FB(e)`,
  },
  {
    seam: "R6/R8: preserve runtime ownership through the native managed-handle conversion (nV is the 5.1.48 iZ)",
    before: "function nV(e){return{task_id:e.task_id,kind:\"in-process\",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:(t,n)=>e.steer(t,n),followUp:(t,n)=>e.followUp(t,n),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}}}",
    after: `function nV(e){let t={task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:(t,n)=>e.steer(t,n),followUp:(t,n)=>e.followUp(t,n),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}};let n=${key}.runtimeOwners.get(e);return void 0!==n&&${key}.runtimeOwners.set(t,n),t}`,
  },
  {
    seam: "R8: read session identity through the original RPC client, never launcher PID metadata",
    before: "getEntries:e=>o.getEntries(e)})",
    after: `getEntries:e=>o.getEntries(e),[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:async()=>{let e=await o.send({type:"get_state"});if(!e.success||e.command!=="get_state")throw Error("RPC_IDENTITY_UNAVAILABLE");return{session_id:e.data.sessionId}}})`,
  },
  {
    seam: "R6/R8: preserve the private read-only RPC identity port on its original managed handle",
    before: "getEntries:e=>n(e)},lastAssistantText:",
    after: `getEntries:e=>n(e)},...void 0===e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]?{}:{[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]},lastAssistantText:`,
  },
]);

// 5.1.81 rebase: every minified identifier at these seams was re-read from the
// staged stock bundle. R13 keeps the same shape but now carries the import
// rejection handler; the RPC identity seam moves to the fresh RPC start handle
// (`d` is the RPC process) and is copied through the rY wrapper, because the
// wrapper no longer exposes the raw RPC client to its getEntries closure.
export const BASELINE_5181 = "20b052ca970054d4357c5923b087dcb8a0440cdf898945087201145958d0424a";
export const DELTA_5181 = Object.freeze([
  {
    seam: "R6: consume an owner-registered execution policy inside the original native launch",
    before: "async#Ee(e,t,n,r){e.admission?.assertOpen();let i=t.maxDepth??this.#U.config.max_depth,",
    after: `async#Ee(e,t,n,r){t=${key}.reviewPlan(this,e,t);e.admission?.assertOpen();let i=t.maxDepth??this.#U.config.max_depth,`,
  },
  {
    seam: "R6: composeTaskEngine return, same engine object and store",
    before: "return{runPause:j,admissionBarrier:n,manager:A,resolveInheritedExtensions:S,lifecycle:b,",
    after: `return((__coordEngine)=>{${key}.engine(__coordEngine,v.store,e.pi);return __coordEngine})({runPause:j,admissionBarrier:n,manager:A,resolveInheritedExtensions:S,lifecycle:b,`,
  },
  {
    seam: "R6: close the exact engine return expression",
    before: "onStoreMutation:v.onMutation}}import{lstatSync as Xoe",
    after: "onStoreMutation:v.onMutation})}import{lstatSync as Xoe",
  },
  {
    seam: "R7: outcome ports + terminal observation at the original tracker closure",
    before: `function r(t,n,r,i){try{e.store.transition(t,i),kV(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(i){return hv("senpi-task manager terminal record write failed"`,
    after: `${key}.outcomePorts(e);(${key}.replays??=new WeakMap).set(e.store,(...a)=>r(...a));function r(t,n,r,i){let __coordAttempt=${key}.terminalObservers?.get(e.store)?.(t,n,i);try{e.store.transition(t,i),kV(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(i){__coordAttempt?.failed(i);return hv("senpi-task manager terminal record write failed"`,
  },
  {
    seam: "R7: replay-only fence in the native reducer, inside the original store record lock",
    before: `function Xw(e,t){if("cancel"===t.type`,
    after: `function Xw(e,t){let __coordFence=t[Symbol.for("omo.agent-coordination.terminal-fence.v1")];if(__coordFence&&!__coordFence(e))return{applied:!1,record:e,audit:{type:"coordination_replay_fenced"}};if("cancel"===t.type`,
  },
  {
    seam: "R13: awaited lazy barrel readiness, before child construction",
    before: `function Os(){let e=As();return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,t),e=>{throw function(e){return("object"==typeof e&&null!==e?Reflect.get(e,"code"):void 0)===Vs?new Fs(e):e}(e)}),e.promise}`,
    after: `function Os(){let e=As();if(e.module!==void 0)${key}.moduleReady(e.module);return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,${key}.moduleReady(t),t),e=>{throw function(e){return("object"==typeof e&&null!==e?Reflect.get(e,"code"):void 0)===Vs?new Fs(e):e}(e)}),e.promise}`,
  },
  {
    seam: "R8: native in-process turn factory owns the exact AgentSession parameter",
    before: "}});return{handle:{task_id:e,sessionId:t.sessionId,",
    after: `}});return((__coordTurn)=>{${key}.runtimeOwners.set(__coordTurn.handle,{task_id:e,runtime:new WeakRef(t)});return __coordTurn})({handle:{task_id:e,sessionId:t.sessionId,`,
  },
  {
    seam: "R8: close native in-process turn factory capture",
    before: "await CW(t))}},beginTurn:l}}async function MW(e)",
    after: "await CW(t))}},beginTurn:l})}async function MW(e)",
  },
  {
    seam: "R6/R8: preserve runtime ownership through the native managed-handle conversion",
    before: `function nY(e){return{task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:(t,n)=>e.steer(t,n),followUp:(t,n)=>e.followUp(t,n),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}}}`,
    after: `function nY(e){let t={task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:(t,n)=>e.steer(t,n),followUp:(t,n)=>e.followUp(t,n),abort:()=>e.abort(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}};let n=${key}.runtimeOwners.get(e);return void 0!==n&&${key}.runtimeOwners.set(t,n),t}`,
  },
  {
    seam: "R8: read session identity through the original RPC client, never launcher PID metadata",
    before: "get sessionId(){return t},get pid(){return l.pid??void 0},steer:",
    after: `get sessionId(){return t},get pid(){return l.pid??void 0},[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:async()=>{let e=await d.send({type:"get_state"});if(!e.success||e.command!=="get_state")throw Error("RPC_IDENTITY_UNAVAILABLE");return{session_id:e.data.sessionId}},steer:`,
  },
  {
    seam: "R6/R8: preserve the private read-only RPC identity port on its original managed handle",
    before: "getEntries:e=>n(e)},lastAssistantText:",
    after: `getEntries:e=>n(e)},...void 0===e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]?{}:{[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]},lastAssistantText:`,
  },
]);

export const BASELINE_51107 = "03304163ea786c9ca0313db7dc47e8a7ef51ab82d8917e09ca0c1152aee079b1";
export const DELTA_51107 = Object.freeze([
  {
    seam: "R6: carry owner policy to the spec cloned by native admission",
    before: "async start(e){return this.#xe.run(e,void 0,e=>this.#qe(e),e.resumeCredential)}",
    after: `async start(e){return this.#xe.run(e,void 0,t=>{let n=${key}.reviewExecutions,r=n.get(e);if(r?.deref()===this){n.delete(e);n.set(t,r)}return this.#qe(t)},e.resumeCredential)}`,
  },
  {
    seam: "R6: consume an owner-registered execution policy inside the original native launch",
    before: "async#Le(e,t,n,r){e.admission?.assertOpen();let i=t.maxDepth??this.#Y.config.max_depth,",
    after: `async#Le(e,t,n,r){t=${key}.reviewPlan(this,e,t);e.admission?.assertOpen();let i=t.maxDepth??this.#Y.config.max_depth,`,
  },
  {
    seam: "R6: composeTaskEngine return, same engine object and store",
    before: "return{runPause:L,admissionBarrier:r,manager:O,resolveInheritedExtensions:I,lifecycle:S,",
    after: `return((__coordEngine)=>{${key}.engine(__coordEngine,_.store,e.pi);return __coordEngine})({runPause:L,admissionBarrier:r,manager:O,resolveInheritedExtensions:I,lifecycle:S,`,
  },
  {
    seam: "R6: close the exact engine return expression",
    before: "registerOwnerResumeFence:e=>(n=e,()=>{n===e&&(n=void 0)})}}import{lstatSync as Gce",
    after: "registerOwnerResumeFence:e=>(n=e,()=>{n===e&&(n=void 0)})})}import{lstatSync as Gce",
  },
  {
    seam: "R7: outcome ports + terminal observation at the original tracker closure",
    before: `function i(t,n,i,o){try{e.store.transition(t,o),MX(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(o){return jv("senpi-task manager terminal record write failed"`,
    after: `${key}.outcomePorts(e);(${key}.replays??=new WeakMap).set(e.store,(...a)=>i(...a));function i(t,n,i,o){let __coordAttempt=${key}.terminalObservers?.get(e.store)?.(t,n,o);try{e.store.transition(t,o),MX(e.liveHandle(t),t,e.tryLoad(t)?.status)}catch(o){__coordAttempt?.failed(o);return jv("senpi-task manager terminal record write failed"`,
  },
  {
    seam: "R7: replay-only fence in the native reducer, inside the original store record lock",
    before: `function Hb(e,t){if("cancel"===t.type`,
    after: `function Hb(e,t){let __coordFence=t[Symbol.for("omo.agent-coordination.terminal-fence.v1")];if(__coordFence&&!__coordFence(e))return{applied:!1,record:e,audit:{type:"coordination_replay_fenced"}};if("cancel"===t.type`,
  },
  {
    seam: "R13: awaited lazy barrel readiness, before child construction",
    before: `function Os(){let e=As();return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,t),e=>{throw function(e){return("object"==typeof e&&null!==e?Reflect.get(e,"code"):void 0)===Vs?new Fs(e):e}(e)}),e.promise}`,
    after: `function Os(){let e=As();if(e.module!==void 0)${key}.moduleReady(e.module);return e.promise??=import("@code-yeongyu/senpi").then(t=>(e.module=t,${key}.moduleReady(t),t),e=>{throw function(e){return("object"==typeof e&&null!==e?Reflect.get(e,"code"):void 0)===Vs?new Fs(e):e}(e)}),e.promise}`,
  },
  {
    seam: "R8: native in-process turn factory owns the exact AgentSession parameter",
    before: "}});return{handle:{task_id:e,sessionId:t.sessionId,",
    after: `}});return((__coordTurn)=>{${key}.runtimeOwners.set(__coordTurn.handle,{task_id:e,runtime:new WeakRef(t)});return __coordTurn})({handle:{task_id:e,sessionId:t.sessionId,`,
  },
  {
    seam: "R8: close native in-process turn factory capture",
    before: "await PK(t))}},beginTurn:f}}function CK(e)",
    after: "await PK(t))}},beginTurn:f})}function CK(e)",
  },
  {
    seam: "R6/R8: preserve runtime ownership through the native managed-handle conversion",
    before: `function S0(e){return{task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:(t,n)=>e.steer(t,n),followUp:(t,n)=>e.followUp(t,n),abort:()=>e.abort(),markStopping:()=>e.markStopping?.(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}}}`,
    after: `function S0(e){let t={task_id:e.task_id,kind:"in-process",sessionId:e.sessionId,pid:void 0,...void 0===e.runPause?{}:{runPause:e.runPause},effectiveModel:()=>e.effectiveModel(),steer:(t,n)=>e.steer(t,n),followUp:(t,n)=>e.followUp(t,n),abort:()=>e.abort(),markStopping:()=>e.markStopping?.(),subscribe:t=>e.subscribe(t),waitForOutcome:()=>e.waitForIdle(),lastAssistantText:()=>e.lastAssistantText(),dispose:async()=>{await e.dispose()}};let n=${key}.runtimeOwners.get(e);return void 0!==n&&${key}.runtimeOwners.set(t,n),t}`,
  },
  {
    seam: "R8: read session identity through the original RPC client, never launcher PID metadata",
    before: "get sessionId(){return t},get pid(){return l.pid??void 0},steer:",
    after: `get sessionId(){return t},get pid(){return l.pid??void 0},[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:async()=>{let e=await d.send({type:"get_state"});if(!e.success||e.command!=="get_state")throw Error("RPC_IDENTITY_UNAVAILABLE");return{session_id:e.data.sessionId}},steer:`,
  },
  {
    seam: "R6/R8: preserve the private read-only RPC identity port on its original managed handle",
    before: "getEntries:e=>n(e)},lastAssistantText:",
    after: `getEntries:e=>n(e)},...void 0===e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]?{}:{[Symbol.for("omo.agent-coordination.rpc-identity.v1")]:e[Symbol.for("omo.agent-coordination.rpc-identity.v1")]},lastAssistantText:`,
  },
]);

export const BASELINES = Object.freeze({
  [BASELINE_51107]: Object.freeze({
    omo: "5.1.107", senpi: "2026.12.11", deltas: DELTA_51107, pins: "task-1/source-pins-51107.json",
    source: "omo-ai 5.1.107 stock task bundle, before local composition",
  }),
  [BASELINE]: Object.freeze({
    omo: "5.1.38", senpi: "2026.10.19", deltas: DELTA, pins: "task-1/source-pins.json",
    source: "omo-ai 5.1.38 installed bundle; original semantic references d7e224e478a4a77dba0d2104c336fdc72ad301e3 (R6/R7/R8/R13)",
  }),
  [BASELINE_5148]: Object.freeze({
    omo: "5.1.48", senpi: "2026.10.25-2", deltas: DELTA_5148, pins: "task-1/source-pins-5148.json",
    source: "omo-ai 5.1.48 npm tarball; upstream source revision not pinned by this port",
  }),
  [BASELINE_5160]: Object.freeze({
    omo: "5.1.60", senpi: "2026.11.2-3", deltas: DELTA_5160, pins: "task-1/source-pins-5160.json",
    source: "omo-ai 5.1.60 npm tarball (stage-omo-ai-5.1.60); upstream source revision not pinned by this port",
  }),
  [BASELINE_5144]: Object.freeze({
    omo: "5.1.44", senpi: "2026.10.21-3", deltas: DELTA_5144, pins: "task-1/source-pins-5144.json",
    source: "omo-ai 5.1.44 npm tarball; upstream source revision not pinned by this port",
  }),
  [BASELINE_5140]: Object.freeze({
    omo: "5.1.40", senpi: "2026.10.19-2", deltas: DELTA_5140, pins: "task-1/source-pins-5140.json",
    source: "omo-ai 5.1.40 npm tarball; upstream source revision not pinned by this port",
  }),
  [BASELINE_5181]: Object.freeze({
    omo: "5.1.81", senpi: "2026.11.19-5", deltas: DELTA_5181, pins: "task-1/source-pins-5181.json",
    source: "staged omo-ai 5.1.81 package; upstream source revision not pinned by this port",
  }),
});

function candidatePath(file) {
  const absolute = path.resolve(file);
  const relative = path.relative(attempt, absolute);
  if (!relative || path.isAbsolute(relative) || relative.startsWith("..")) {
    throw new Error("CANDIDATE_OUTSIDE_ATTEMPT");
  }
  let parent = path.dirname(absolute);
  while (!fs.existsSync(parent)) parent = path.dirname(parent);
  const resolved = fs.realpathSync(parent);
  const parentRelative = path.relative(fs.realpathSync(attempt), resolved);
  if (path.isAbsolute(parentRelative) || parentRelative.startsWith("..")) {
    throw new Error("CANDIDATE_PARENT_ESCAPES_ATTEMPT");
  }
  if (fs.existsSync(absolute) && fs.lstatSync(absolute).isSymbolicLink()) {
    throw new Error("CANDIDATE_IS_SYMLINK");
  }
  return absolute;
}

export function buildAdapter({ input = bundle, output }) {
  output = candidatePath(output);
  if (path.resolve(input) === output) throw new Error("INPUT_IS_OUTPUT");
  const original = fs.readFileSync(input);
  const baseline = digest(original);
  const spec = BASELINES[baseline];
  if (!spec) throw new Error("BUNDLE_DRIFT_REFUSED");
  const pins = JSON.parse(fs.readFileSync(path.join(pinsDir, spec.pins), "utf8"));
  const sdkPins = baseline === BASELINE_51107 ? pins.files : pins.files.filter((file) => /agent-session\.(?:js|d\.ts)$/.test(file.path));
  if (baseline === BASELINE_51107 && sdkPins.length !== 2) throw new Error("SDK_PINS_INCOMPLETE");
  for (const pin of sdkPins) {
    if (digest(fs.readFileSync(pin.path)) !== pin.sha256) throw new Error("SDK_DRIFT_REFUSED");
  }
  let text = original.toString();
  const anchors = spec.deltas.map((delta) => {
    const count = text.split(delta.before).length - 1;
    if (count !== 1) throw new Error(`ANCHOR_NOT_UNIQUE: ${delta.seam}: ${count}`);
    const offset = text.indexOf(delta.before);
    text = text.replace(delta.before, delta.after);
    return { ...delta, offset, count };
  });
  text = bootstrapFor(baseline) + text;
  const manifest = {
    adapter_version: 2, input: path.resolve(input), output, baseline_sha256: baseline,
    candidate_sha256: digest(text), sdk_sha256: Object.fromEntries(sdkPins.map((p) => [p.path, p.sha256])),
    anchors, bootstrap: bootstrapFor(baseline), reason: "No public SDK port exposes the live TaskComponent engine, OutcomeTrackerPorts, or the exact AgentSession owned by its managed child handle.",
    removal: { backup: output + ".baseline", expected_sha256: baseline, hash_guarded: true },
    mode_absent: "Weak discovery only; no session/handle/SDK copy, mutation, or native outcome wrapping.",
    runtime_ownership: {
      capture: "R8 native turn factory(task_id, session, completion): exact session parameter, keyed by the returned runner handle",
      propagation: "R6/R8 managed-handle conversion(runnerHandle): the same ownership entry, keyed by the returned ManagedChildHandle",
      validation: "Same live native manager/outcome handle and current task/epoch; runtime object identity, never constructor or session-ID membership",
      references: "WeakMap handle keys and WeakRef AgentSession values; native lifetime remains unchanged",
    },
    source: spec.source, baseline: { omo: spec.omo, senpi: spec.senpi },
    license: "Installed plugin LICENSE and NOTICE apply to the input; only this small delta is product source.",
  };
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output + ".baseline", original, { flag: "wx" });
  fs.writeFileSync(output, text, { flag: "wx" });
  fs.writeFileSync(output + ".manifest.json", JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
  // Resolve imports to the installed modules' real paths, not a second SDK installation.
  const modules = path.join(path.dirname(output), "node_modules");
  if (!fs.existsSync(modules)) fs.symlinkSync(
    path.resolve(path.dirname(installedBundle), "../../.."), modules, "junction");
  return manifest;
}

export function removeAdapter(manifest) {
  const output = candidatePath(manifest.output);
  if (digest(fs.readFileSync(output)) !== manifest.candidate_sha256) throw new Error("REMOVAL_DRIFT_REFUSED");
  const baseline = fs.readFileSync(candidatePath(manifest.removal.backup));
  if (digest(baseline) !== (manifest.baseline_sha256 ?? BASELINE)) throw new Error("BACKUP_DRIFT_REFUSED");
  fs.writeFileSync(output, baseline);
  return { restored_sha256: digest(fs.readFileSync(output)), matches_baseline: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = process.argv[process.argv.indexOf("--output") + 1];
  if (!process.argv.includes("--output") || !output) throw new Error("--output is required");
  const inputArg = process.argv.includes("--input") ? process.argv[process.argv.indexOf("--input") + 1] : undefined;
  console.log(JSON.stringify(buildAdapter({ output, ...(inputArg ? { input: inputArg } : {}) })));
}
