// Local-only evidence explorer. No SDK, transport, consent, model or persistence imports.
import baseCSS from './style.css?inline'
import competitionCSS from './competition.css?inline'
import livingCSS from './living-network.css?inline'
import v3CSS from './network-v3.css?inline'
import {createNetworkV3,NETWORK_V3_PROVENANCE} from './network-v3-data.js'
import {renderGraphView as renderV3,disposeGraphView as disposeV3} from './graph-view-v3.js'
import {renderGraphView as renderV2,disposeGraphView as disposeV2} from './graph-view.js'

export function mountNetworkV3(){
 const host=document.createElement('section');host.id='network-v3';host.tabIndex=-1;host.setAttribute('aria-label','Living Network V3 synthetic evidence explorer')
 const root=host.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent=baseCSS+competitionCSS+livingCSS+v3CSS;root.append(style)
 const article=document.createElement('article');article.className='atlas'
 article.innerHTML='<header class="atlas-header"><div><p class="atlas-eyebrow"><span></span> LIVING NETWORK / V3</p><h2>Every connection.<br><em>A reason to look closer.</em></h2><p class="atlas-intro">A fictional consortium. Twenty entities. Thirty-two explicit relationships. Follow a connection back to the sentence that supports it.</p></div><div class="atlas-case"><span>REVIEWED SYNTHETIC CASE / 02</span><strong>Aster Consortium</strong><p>12 people · 8 organizations<br>32 source-backed relations</p><small>LOCAL EVIDENCE EXPLORER<br>No model or cloud request</small></div></header><div class="atlas-bar"><p>AUTHORED SYNTHETIC <span>/</span> CLAIM-VALIDATED <span>/</span> LOCAL VIEW</p><div role="group" aria-label="Graph renderer version"><button type="button" data-version="3" aria-pressed="true">V3 cinematic</button><button type="button" data-version="2" aria-pressed="false">V2 rollback</button></div></div><div id="atlas-graph" class="graph-view living-graph"></div><p class="atlas-motion-note">Particle motion shows the direction of a reviewed relationship. It does not represent network traffic or model execution. Filters only change emphasis; the evidence remains unchanged.</p><details class="atlas-source"><summary>Read the reviewed synthetic evidence <span>32 explicit claims · co-occurrence excluded</span></summary><div class="atlas-paper"><p>FICTIONAL CASE NOTE / LOCAL SOURCE</p><pre id="atlas-source-text"></pre></div></details><footer class="atlas-footer"><span>Source integrity / SHA-256</span><code id="atlas-source-hash">Computing locally…</code><p>This case is separate from the workbench’s consent-bound graph. Exploring it grants no cloud authorization.</p></footer>'
 root.append(article)
 const model=createNetworkV3(),view=root.querySelector('#atlas-graph')
 host.dataset.provenance=NETWORK_V3_PROVENANCE
 root.querySelector('#atlas-source-text').textContent=model.sourceText
 crypto.subtle.digest('SHA-256',new TextEncoder().encode(model.sourceText)).then(hash=>{root.querySelector('#atlas-source-hash').textContent=[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')})
 function draw(version){
  disposeV3(view);disposeV2(view);view.className='graph-view living-graph'
  ;(version==='3'?renderV3:renderV2)(view,{safeGraph:model.safeGraph,localGraph:model.localGraph,sourceText:model.sourceText})
  const originals=view.querySelector('.graph-originals-toggle input');originals.id='atlas-originals';originals.checked=true;originals.dispatchEvent(new Event('change'))
  for(const b of root.querySelectorAll('[data-version]'))b.setAttribute('aria-pressed',String(b.dataset.version===version))
  host.dataset.version=version
 }
 for(const button of root.querySelectorAll('[data-version]'))button.onclick=()=>draw(button.dataset.version)
 const mount=document.querySelector('#network-mount')
 if(mount)mount.append(host)
 draw('3')
}
