import {
  Component, ElementRef, AfterViewInit, OnDestroy,
  ViewChild, ViewEncapsulation, NgZone, Input, OnChanges,
} from '@angular/core';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ApiService, CategorySpend, AccountCashback } from '../api.service';

interface FlowNode {
  id: string; label: string; amount: string;
  type: 'income' | 'account' | 'expense'; color: number; cssColor: string;
}
interface FlowLink { from: string; to: string; strength: number; }

const PALETTE = {
  income:  [0x00e5ff, 0x00ffa3, 0x7c4dff, 0x40c4ff],
  account: [0xff173f, 0xff6d00, 0xf50057],
  expense: [0xff4081, 0xffab40, 0x69f0ae, 0xea80fc, 0xff6e40, 0x40ffff, 0xb2ff59, 0xffd740],
};
const CSS: Record<number, string> = {
  0x00e5ff:'#00e5ff', 0x00ffa3:'#00ffa3', 0x7c4dff:'#7c4dff', 0x40c4ff:'#40c4ff',
  0xff173f:'#ff173f', 0xff6d00:'#ff6d00', 0xf50057:'#f50057',
  0xff4081:'#ff4081', 0xffab40:'#ffab40', 0x69f0ae:'#69f0ae', 0xea80fc:'#ea80fc',
  0xff6e40:'#ff6e40', 0x40ffff:'#40ffff', 0xb2ff59:'#b2ff59', 0xffd740:'#ffd740',
};
const COL_X = { income: -14, account: 0, expense: 14 };

function fmt(n: number): string {
  if (n >= 100000) return `₹${(n/100000).toFixed(1)}L`;
  if (n >= 1000)   return `₹${(n/1000).toFixed(1)}K`;
  return `₹${n.toFixed(0)}`;
}

@Component({
  selector: 'app-cash-flow-sankey',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="cf-root">
      <div class="cf-cols">
        <div class="cf-col-head" style="color:#00e5ff"><span class="cf-col-dot" style="background:#00e5ff;box-shadow:0 0 10px #00e5ff"></span>INFLOW SOURCES</div>
        <div class="cf-col-head" style="color:#ff173f"><span class="cf-col-dot" style="background:#ff173f;box-shadow:0 0 10px #ff173f"></span>VAULT ACCOUNTS</div>
        <div class="cf-col-head" style="color:#ff4081"><span class="cf-col-dot" style="background:#ff4081;box-shadow:0 0 10px #ff4081"></span>OUTFLOW EXITS</div>
      </div>
      <div #canvas3d class="cf-canvas"></div>
      <div #overlay class="cf-overlay">
        @for (node of nodes; track node.id) {
          <div class="cf-card" [attr.data-id]="node.id" [style.--c]="node.cssColor">
            <div class="cf-card-body">
              <span class="cf-card-label">{{ node.label }}</span>
              <strong class="cf-card-amount">{{ node.amount }}</strong>
            </div>
          </div>
        }
      </div>
      <div class="cf-legend">
        <span><i style="background:#00e5ff;box-shadow:0 0 6px #00e5ff"></i>Income</span>
        <span><i style="background:#ff173f;box-shadow:0 0 6px #ff173f"></i>Accounts</span>
        <span><i style="background:#ff4081;box-shadow:0 0 6px #ff4081"></i>Expenses</span>
        <b>{{ totalFlow }} TOTAL SPEND</b>
      </div>
    </div>
  `,
  styles: [`
    .cf-root { position:relative;width:100%;height:620px;background:radial-gradient(ellipse at 50% 0%,rgba(255,23,63,.07) 0%,transparent 55%),linear-gradient(180deg,#07080a 0%,#0b0c10 100%);border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,.07); }
    .cf-cols { position:absolute;top:0;left:0;right:0;display:grid;grid-template-columns:1fr 1fr 1fr;padding:16px 40px 0;z-index:10;pointer-events:none; }
    .cf-col-head { display:flex;align-items:center;gap:7px;font:600 8px/1 'Inter',monospace;letter-spacing:.18em;justify-content:center; }
    .cf-col-dot { width:5px;height:5px;border-radius:50%;flex-shrink:0; }
    .cf-canvas { position:absolute;inset:0;z-index:1; }
    .cf-canvas canvas { width:100%!important;height:100%!important; }
    .cf-overlay { position:absolute;inset:0;z-index:5;pointer-events:none; }
    .cf-card { position:absolute;transform:translate(-50%,-50%);padding:9px 14px;background:rgba(8,9,12,.82);backdrop-filter:blur(12px);border:1px solid color-mix(in srgb,var(--c) 35%,transparent);border-radius:3px 12px 3px 12px;box-shadow:0 0 24px color-mix(in srgb,var(--c) 12%,transparent),inset 0 1px rgba(255,255,255,.04);white-space:nowrap; }
    .cf-card-label { display:block;color:rgba(255,255,255,.5);font:600 8px/1 'Inter',monospace;letter-spacing:.14em;text-transform:uppercase;margin-bottom:4px; }
    .cf-card-amount { display:block;color:var(--c);font:600 15px/1 'Outfit',sans-serif;text-shadow:0 0 14px var(--c); }
    .cf-legend { position:absolute;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:20px;padding:8px 18px;background:rgba(0,0,0,.6);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.07);border-radius:99px;z-index:10;pointer-events:none; }
    .cf-legend span { display:flex;align-items:center;gap:6px;color:rgba(255,255,255,.45);font:600 8px/1 'Inter',monospace;letter-spacing:.12em; }
    .cf-legend i { width:5px;height:5px;border-radius:50%; }
    .cf-legend b { color:#ff173f;font:600 8px/1 'Inter',monospace;letter-spacing:.14em;margin-left:8px; }
  `],
})
export class CashFlowSankeyComponent implements AfterViewInit, OnDestroy, OnChanges {
  @ViewChild('canvas3d') canvasRef!: ElementRef<HTMLDivElement>;
  @ViewChild('overlay')  overlayRef!: ElementRef<HTMLDivElement>;

  nodes: FlowNode[] = [];
  links: FlowLink[] = [];
  totalFlow = '—';

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer!: EffectComposer;
  private raf = 0;
  private clock = new THREE.Clock();
  private gems: Map<string, THREE.Group> = new Map();
  private streams: { curve: THREE.CatmullRomCurve3; pts: THREE.Points; progress: number; speed: number }[] = [];
  private sceneReady = false;

  constructor(private zone: NgZone, private api: ApiService) {}

  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.initThree();
      this.animate();
    });
    window.addEventListener('resize', this.onResize);
    this.loadData();
  }

  ngOnChanges() { if (this.sceneReady) this.loadData(); }

  ngOnDestroy() {
    cancelAnimationFrame(this.raf);
    this.renderer?.dispose();
    window.removeEventListener('resize', this.onResize);
  }

  private loadData() {
    this.api.getSpendByCategory().subscribe(cats => {
      this.api.getCashbackByAccount().subscribe(accs => {
        this.zone.run(() => {
          this.buildGraph(cats, accs);
        });
      });
    });
  }

  private buildGraph(cats: CategorySpend[], accs: AccountCashback[]) {
    // Build nodes
    const incomeNodes: FlowNode[] = [];
    const accountNodes: FlowNode[] = accs.map((a, i) => ({
      id: `acc_${a.accountId}`,
      label: a.accountName || 'Account',
      amount: fmt(a.totalSpend),
      type: 'account' as const,
      color: PALETTE.account[i % PALETTE.account.length],
      cssColor: CSS[PALETTE.account[i % PALETTE.account.length]],
    }));

    // Use categories as expense nodes, filter out tiny ones
    const totalSpend = cats.reduce((s, c) => s + c.amount, 0);
    const expenseNodes: FlowNode[] = cats
      .filter(c => c.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .map((c, i) => ({
        id: `cat_${c.category}`,
        label: c.category,
        amount: fmt(c.amount),
        type: 'expense' as const,
        color: PALETTE.expense[i % PALETTE.expense.length],
        cssColor: CSS[PALETTE.expense[i % PALETTE.expense.length]],
      }));

    // If we have cashback credits, show as income node
    const totalCashback = accs.reduce((s, a) => s + a.cashback, 0);
    if (totalCashback > 0) {
      incomeNodes.push({
        id: 'cashback', label: 'Cashback', amount: fmt(totalCashback),
        type: 'income', color: PALETTE.income[1], cssColor: CSS[PALETTE.income[1]],
      });
    }
    // Add a "Spend" income node representing total billing
    if (totalSpend > 0) {
      incomeNodes.push({
        id: 'total_spend', label: 'Total Billed', amount: fmt(totalSpend),
        type: 'income', color: PALETTE.income[0], cssColor: CSS[PALETTE.income[0]],
      });
    }

    this.nodes = [...incomeNodes, ...accountNodes, ...expenseNodes];
    this.totalFlow = fmt(totalSpend);

    // Build links: income → accounts → expenses
    const links: FlowLink[] = [];
    incomeNodes.forEach(inc => {
      accountNodes.forEach(acc => {
        links.push({ from: inc.id, to: acc.id, strength: 0.8 });
      });
    });
    accountNodes.forEach(acc => {
      const accData = accs.find(a => `acc_${a.accountId}` === acc.id);
      const accSpend = accData?.totalSpend || totalSpend;
      expenseNodes.forEach(exp => {
        const cat = cats.find(c => `cat_${c.category}` === exp.id);
        const strength = cat ? Math.min(cat.amount / accSpend, 1) : 0.2;
        links.push({ from: acc.id, to: exp.id, strength });
      });
    });
    this.links = links;

    // Rebuild 3D scene with new data
    this.rebuildScene();
    requestAnimationFrame(() => this.positionCards());
  }

  private nodePosition(id: string): THREE.Vector3 {
    const node = this.nodes.find(n => n.id === id);
    if (!node) return new THREE.Vector3();
    const col = node.type;
    const ids = this.nodes.filter(n => n.type === col).map(n => n.id);
    const idx = ids.indexOf(id);
    const total = ids.length;
    const y = (idx - (total - 1) / 2) * 4.2;
    return new THREE.Vector3(COL_X[col as keyof typeof COL_X], y, 0);
  }

  private initThree() {
    const el = this.canvasRef.nativeElement;
    const w = el.clientWidth || 800, h = el.clientHeight || 620;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.1, 200);
    this.camera.position.set(0, 0, 28);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    el.appendChild(this.renderer.domElement);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 1.2, 0.5, 0.78));
    this.scene.add(new THREE.AmbientLight(0x111122, 1));
    const pl1 = new THREE.PointLight(0xff173f, 3, 40); pl1.position.set(0, 0, 10); this.scene.add(pl1);
    const pl2 = new THREE.PointLight(0x00e5ff, 2, 30); pl2.position.set(-14, 0, 8); this.scene.add(pl2);
    const pl3 = new THREE.PointLight(0xff4081, 2, 30); pl3.position.set(14, 0, 8); this.scene.add(pl3);
    this.createGridPlane();
    this.sceneReady = true;
  }

  private rebuildScene() {
    // Clear old gems and streams
    this.gems.forEach(g => this.scene.remove(g));
    this.gems.clear();
    this.streams.forEach(s => this.scene.remove(s.pts));
    this.streams = [];
    // Remove old tubes/lines (keep grid and lights)
    const toRemove = this.scene.children.filter(c => c instanceof THREE.Mesh || c instanceof THREE.Line);
    toRemove.forEach(c => this.scene.remove(c));
    this.createGridPlane();
    this.createColumnDividers();
    this.nodes.forEach(n => this.createGem(n));
    this.links.forEach(l => this.createStream(l));
  }

  private createGridPlane() {
    const size = 50, div = 40;
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.025 });
    for (let i = -div / 2; i <= div / 2; i++) {
      const step = (i / div) * size;
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-size/2,step,-1),new THREE.Vector3(size/2,step,-1)]),mat));
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(step,-size/2,-1),new THREE.Vector3(step,size/2,-1)]),mat));
    }
  }

  private createColumnDividers() {
    [-7, 7].forEach(x => {
      const mat = new THREE.LineBasicMaterial({ color: 0xff173f, transparent: true, opacity: 0.12 });
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,-12,0),new THREE.Vector3(x,12,0)]),mat));
    });
  }

  private createGem(node: FlowNode) {
    const group = new THREE.Group();
    group.position.copy(this.nodePosition(node.id));
    const color = new THREE.Color(node.color);
    const geo = node.type === 'income' ? new THREE.OctahedronGeometry(0.7, 0)
              : node.type === 'account' ? new THREE.IcosahedronGeometry(0.85, 0)
              : new THREE.TetrahedronGeometry(0.7, 0);
    const mat = new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.1, transparent: true, opacity: 0.85 });
    const gem = new THREE.Mesh(geo, mat); (gem as any).isGem = true; group.add(gem);
    const wire = new THREE.Mesh(geo.clone(), new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.25 }));
    wire.scale.setScalar(1.35); group.add(wire);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.018, 8, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 }));
    ring.rotation.x = Math.PI / 2; (ring as any).isRing = true; group.add(ring);
    this.gems.set(node.id, group);
    this.scene.add(group);
  }

  private createStream(link: FlowLink) {
    const fromPos = this.nodePosition(link.from);
    const toPos   = this.nodePosition(link.to);
    const fromNode = this.nodes.find(n => n.id === link.from);
    if (!fromNode) return;
    const mid = fromPos.clone().lerp(toPos, 0.5); mid.z = 3 + link.strength * 2;
    const curve = new THREE.CatmullRomCurve3([fromPos.clone().add(new THREE.Vector3(0.8,0,0)), mid, toPos.clone().add(new THREE.Vector3(-0.8,0,0))]);
    const tubeMat = new THREE.MeshBasicMaterial({ color: fromNode.color, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending });
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.025, 6, false), tubeMat));
    const count = Math.round(20 + link.strength * 30);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c = new THREE.Color(fromNode.color);
    for (let i = 0; i < count; i++) {
      const p = curve.getPoint(i / count);
      positions[i*3]=p.x; positions[i*3+1]=p.y; positions[i*3+2]=p.z;
      colors[i*3]=c.r; colors[i*3+1]=c.g; colors[i*3+2]=c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(colors, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(pts);
    this.streams.push({ curve, pts, progress: Math.random(), speed: 0.18 + link.strength * 0.22 });
  }

  private positionCards() {
    if (!this.overlayRef) return;
    const el = this.canvasRef.nativeElement;
    const w = el.clientWidth, h = el.clientHeight;
    this.nodes.forEach(node => {
      const projected = this.nodePosition(node.id).clone().project(this.camera);
      const x = (projected.x * 0.5 + 0.5) * w;
      const y = (-(projected.y * 0.5) + 0.5) * h;
      const card = this.overlayRef.nativeElement.querySelector(`[data-id="${node.id}"].cf-card`) as HTMLElement;
      if (card) { card.style.left = `${x}px`; card.style.top = `${y}px`; }
    });
  }

  private animate = () => {
    this.raf = requestAnimationFrame(this.animate);
    const t = this.clock.getElapsedTime();
    this.gems.forEach(group => {
      group.children.forEach((child: any) => {
        if (child.isGem) { child.rotation.y += 0.008; child.rotation.x += 0.004; child.position.y = Math.sin(t * 1.2 + group.position.x) * 0.12; }
        if (child.isRing) child.rotation.z += 0.012;
      });
    });
    this.streams.forEach(s => {
      s.progress = (s.progress + s.speed * 0.016) % 1;
      const posAttr = s.pts.geometry.attributes['position'] as THREE.BufferAttribute;
      const positions = posAttr.array as Float32Array;
      const count = positions.length / 3;
      for (let i = 0; i < count; i++) {
        const p = s.curve.getPoint((s.progress + i / count) % 1);
        positions[i*3]=p.x; positions[i*3+1]=p.y; positions[i*3+2]=p.z;
      }
      posAttr.needsUpdate = true;
      (s.pts.material as THREE.PointsMaterial).opacity = 0.6 + Math.sin(t * 3 + s.progress * 6) * 0.3;
    });
    this.camera.position.x = Math.sin(t * 0.15) * 0.8;
    this.camera.position.y = Math.sin(t * 0.1) * 0.4;
    this.camera.lookAt(0, 0, 0);
    this.positionCards();
    this.composer.render();
  };

  private onResize = () => {
    const el = this.canvasRef.nativeElement;
    const w = el.clientWidth, h = el.clientHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h); this.composer.setSize(w, h);
    this.positionCards();
  };
}
