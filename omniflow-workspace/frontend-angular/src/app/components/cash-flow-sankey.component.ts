import {
  Component,
  ElementRef,
  AfterViewInit,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { sankey, sankeyLinkHorizontal } from 'd3-sankey';

/* ═══════════════════════════════════════════════════════════════════════════
   VANTA VAULT - CINEMATIC MONEY FLOW COMMAND CENTER
   Premium WebGL visualization with advanced post-processing
═══════════════════════════════════════════════════════════════════════════ */

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOM SHADERS
// ─────────────────────────────────────────────────────────────────────────────

const HologramShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    scanlineIntensity: { value: 0.15 },
    glitchIntensity: { value: 0.02 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float scanlineIntensity;
    uniform float glitchIntensity;
    varying vec2 vUv;
    
    float random(vec2 st) {
      return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
    }
    
    void main() {
      vec2 uv = vUv;
      
      // Subtle glitch offset
      float glitch = step(0.99, random(vec2(time * 0.01, floor(vUv.y * 20.0))));
      uv.x += glitch * glitchIntensity * (random(vec2(time)) - 0.5);
      
      vec4 color = texture2D(tDiffuse, uv);
      
      // Scanlines
      float scanline = sin(vUv.y * 800.0 + time * 2.0) * 0.5 + 0.5;
      color.rgb -= scanline * scanlineIntensity * 0.5;
      
      // Vignette
      float vignette = 1.0 - length((vUv - 0.5) * 1.2);
      color.rgb *= smoothstep(0.0, 0.7, vignette);
      
      // Chromatic aberration
      float caOffset = 0.002;
      color.r = texture2D(tDiffuse, uv + vec2(caOffset, 0.0)).r;
      color.b = texture2D(tDiffuse, uv - vec2(caOffset, 0.0)).b;
      
      gl_FragColor = color;
    }
  `,
};

const EnergyBeamVertexShader = `
  attribute float alpha;
  attribute vec3 customColor;
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vUv;
  
  void main() {
    vAlpha = alpha;
    vColor = customColor;
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = 4.0 * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const EnergyBeamFragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vUv;
  
  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float intensity = 1.0 - (dist * 2.0);
    intensity = pow(intensity, 2.0);
    gl_FragColor = vec4(vColor, vAlpha * intensity);
  }
`;

const HolographicMaterial = `
  uniform float time;
  uniform vec3 baseColor;
  uniform float fresnelPower;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;
  
  void main() {
    // Fresnel effect
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = pow(1.0 - abs(dot(viewDir, vNormal)), fresnelPower);
    
    // Holographic scan lines
    float scan = sin(vUv.y * 100.0 - time * 3.0) * 0.5 + 0.5;
    scan = pow(scan, 8.0);
    
    // Data streams
    float dataStream = sin(vUv.y * 50.0 + time * 5.0) * sin(vUv.x * 30.0 - time * 2.0);
    dataStream = step(0.95, dataStream) * 0.5;
    
    // Final color
    vec3 color = baseColor * (0.3 + fresnel * 0.7);
    color += vec3(0.0, 1.0, 0.8) * scan * 0.3;
    color += vec3(1.0, 0.2, 0.1) * dataStream;
    
    float alpha = 0.4 + fresnel * 0.6 + scan * 0.1;
    gl_FragColor = vec4(color, alpha);
  }
`;

// ─────────────────────────────────────────────────────────────────────────────
// FLOW DATA STRUCTURE
// ─────────────────────────────────────────────────────────────────────────────

interface FlowNode {
  id: string;
  name: string;
  type: 'income' | 'account' | 'expense';
  value: number;
  color: string;
}

interface FlowLink {
  source: string;
  target: string;
  value: number;
}

@Component({
  selector: 'app-cash-flow-sankey',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flow-command-center">
      <!-- Mode Rail -->
      <div class="mode-rail">
        <button 
          *ngFor="let mode of modes" 
          class="mode-btn"
          [class.active]="activeMode === mode.id"
          (click)="setMode(mode.id)">
          <span class="mode-icon">{{ mode.icon }}</span>
          <span class="mode-label">{{ mode.label }}</span>
        </button>
      </div>
      
      <!-- 3D Canvas -->
      <div #container class="canvas-container"></div>
      
      <!-- HUD Overlay -->
      <div class="hud-overlay">
        <div class="hud-corner tl"></div>
        <div class="hud-corner tr"></div>
        <div class="hud-corner bl"></div>
        <div class="hud-corner br"></div>
        
        <!-- Stats Panel -->
        <div class="stats-panel">
          <div class="stat-item">
            <span class="stat-label">TOTAL FLOW</span>
            <span class="stat-value">{{ totalFlow | number:'1.0-0' }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">ACTIVE STREAMS</span>
            <span class="stat-value">{{ activeStreams }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">EFFICIENCY</span>
            <span class="stat-value">{{ efficiency }}%</span>
          </div>
        </div>
        
        <!-- Mini Map -->
        <div class="mini-map">
          <div class="map-dot" *ngFor="let node of nodePositions" 
               [style.left.%]="node.x" [style.top.%]="node.y"
               [style.background]="node.color"></div>
        </div>
      </div>
      
      <!-- 3D Labels Container -->
      <div #labelsContainer class="labels-3d"></div>
    </div>
  `,
  styles: [`
    .flow-command-center {
      position: relative;
      width: 100%;
      height: 700px;
      background: linear-gradient(135deg, #000000 0%, #0a0a12 50%, #000000 100%);
      border-radius: 24px;
      overflow: hidden;
      border: 1px solid rgba(255,50,50,0.2);
    }
    
    .canvas-container {
      width: 100%;
      height: 100%;
    }
    
    /* Mode Rail */
    .mode-rail {
      position: absolute;
      left: 20px;
      top: 50%;
      transform: translateY(-50%);
      display: flex;
      flex-direction: column;
      gap: 8px;
      z-index: 100;
      background: rgba(0,0,0,0.6);
      backdrop-filter: blur(20px);
      padding: 12px 8px;
      border-radius: 16px;
      border: 1px solid rgba(255,50,50,0.3);
    }
    
    .mode-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 12px 16px;
      background: transparent;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 12px;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      color: rgba(255,255,255,0.5);
    }
    
    .mode-btn:hover {
      background: rgba(255,50,50,0.1);
      border-color: rgba(255,50,50,0.4);
      color: rgba(255,255,255,0.8);
    }
    
    .mode-btn.active {
      background: linear-gradient(135deg, rgba(255,50,50,0.3), rgba(255,100,50,0.2));
      border-color: #ff3232;
      color: #ffffff;
      box-shadow: 0 0 30px rgba(255,50,50,0.4), inset 0 0 20px rgba(255,50,50,0.1);
    }
    
    .mode-icon {
      font-size: 20px;
    }
    
    .mode-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
      font-family: 'JetBrains Mono', monospace;
    }
    
    /* HUD Overlay */
    .hud-overlay {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 50;
    }
    
    .hud-corner {
      position: absolute;
      width: 60px;
      height: 60px;
      border: 2px solid rgba(255,50,50,0.5);
    }
    
    .hud-corner.tl { top: 20px; left: 20px; border-right: none; border-bottom: none; }
    .hud-corner.tr { top: 20px; right: 20px; border-left: none; border-bottom: none; }
    .hud-corner.bl { bottom: 20px; left: 20px; border-right: none; border-top: none; }
    .hud-corner.br { bottom: 20px; right: 20px; border-left: none; border-top: none; }
    
    /* Stats Panel */
    .stats-panel {
      position: absolute;
      top: 30px;
      right: 100px;
      display: flex;
      gap: 30px;
      padding: 16px 24px;
      background: rgba(0,0,0,0.7);
      backdrop-filter: blur(20px);
      border-radius: 12px;
      border: 1px solid rgba(255,50,50,0.3);
    }
    
    .stat-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    
    .stat-label {
      font-size: 10px;
      color: rgba(255,255,255,0.5);
      font-weight: 600;
      letter-spacing: 1px;
      font-family: 'JetBrains Mono', monospace;
    }
    
    .stat-value {
      font-size: 24px;
      font-weight: 700;
      color: #ff3232;
      font-family: 'JetBrains Mono', monospace;
      text-shadow: 0 0 20px rgba(255,50,50,0.5);
    }
    
    /* Mini Map */
    .mini-map {
      position: absolute;
      bottom: 30px;
      right: 30px;
      width: 120px;
      height: 80px;
      background: rgba(0,0,0,0.7);
      backdrop-filter: blur(20px);
      border-radius: 8px;
      border: 1px solid rgba(255,50,50,0.3);
      padding: 10px;
    }
    
    .map-dot {
      position: absolute;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      box-shadow: 0 0 10px currentColor;
    }
    
    /* 3D Labels */
    .labels-3d {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 60;
    }
    
    .labels-3d .node-label {
      position: absolute;
      transform: translate(-50%, -50%);
      padding: 8px 16px;
      background: rgba(0,0,0,0.8);
      backdrop-filter: blur(10px);
      border-radius: 8px;
      border: 1px solid rgba(255,50,50,0.5);
      color: white;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      white-space: nowrap;
      opacity: 0;
      transition: opacity 0.3s;
    }
    
    .labels-3d .node-label.visible {
      opacity: 1;
    }
    
    .labels-3d .node-label .label-name {
      font-weight: 600;
      margin-bottom: 2px;
    }
    
    .labels-3d .node-label .label-value {
      color: #ff3232;
      font-size: 13px;
    }
  `],
  encapsulation: ViewEncapsulation.None,
})
export class CashFlowSankeyComponent implements AfterViewInit, OnDestroy {
  @ViewChild('container') containerRef!: ElementRef<HTMLDivElement>;
  @ViewChild('labelsContainer') labelsRef!: ElementRef<HTMLDivElement>;

  modes = [
    { id: 'flow', icon: '◈', label: 'Flow' },
    { id: 'stream', icon: '◉', label: 'Stream' },
    { id: 'pulse', icon: '◎', label: 'Pulse' },
    { id: 'orbit', icon: '⬡', label: 'Orbit' },
  ];
  activeMode = 'flow';
  
  totalFlow = 15420;
  activeStreams = 24;
  efficiency = 94;
  nodePositions: { x: number; y: number; color: string }[] = [];

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private clock = new THREE.Clock();
  private animationId = 0;
  private mouse = { x: 0, y: 0 };
  private targetCameraPos = new THREE.Vector3();
  private hologramPass!: ShaderPass;
  
  // Scene objects
  private centralCore!: THREE.Group;
  private moneyTowers: THREE.Group[] = [];
  private energyBeams: THREE.Points[] = [];
  private dataParticles!: THREE.Points;
  private gridFloor!: THREE.Group;
  private holoRings: THREE.Mesh[] = [];
  private scanBeam!: THREE.Mesh;
  private nodeLabels: { mesh: THREE.Vector3; element: HTMLElement }[] = [];
  
  // Animation state
  private beamAnimations: { 
    points: THREE.Points; 
    curve: THREE.CatmullRomCurve3;
    progress: number;
    speed: number;
  }[] = [];
  
  private cameraAngle = 0;
  private autoOrbit = true;

  ngAfterViewInit() {
    this.initScene();
    this.initPostProcessing();
    this.buildCommandCenter();
    this.bindEvents();
    this.animate();
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.animationId);
    this.renderer?.dispose();
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('resize', this.onResize);
  }

  setMode(mode: string) {
    this.activeMode = mode;
    this.transitionToMode(mode);
  }

  private initScene() {
    const container = this.containerRef.nativeElement;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x000008, 0.015);

    // Camera
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.camera.position.set(0, 12, 25);
    this.camera.lookAt(0, 0, 0);
    this.targetCameraPos.copy(this.camera.position);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    container.appendChild(this.renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x0a0a1a, 0.5);
    this.scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xff3232, 1.5);
    mainLight.position.set(10, 20, 10);
    this.scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0x00ffcc, 0.5);
    fillLight.position.set(-10, 10, -10);
    this.scene.add(fillLight);

    const pointLight1 = new THREE.PointLight(0xff3232, 2, 50);
    pointLight1.position.set(0, 5, 0);
    this.scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x00ffcc, 1, 30);
    pointLight2.position.set(-10, 3, 5);
    this.scene.add(pointLight2);
  }

  private initPostProcessing() {
    const width = this.containerRef.nativeElement.clientWidth;
    const height = this.containerRef.nativeElement.clientHeight;

    this.composer = new EffectComposer(this.renderer);
    
    // Render pass
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Bloom pass
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      1.5,  // strength
      0.4,  // radius
      0.85  // threshold
    );
    this.composer.addPass(bloomPass);

    // Custom hologram pass
    this.hologramPass = new ShaderPass(HologramShader);
    this.hologramPass.uniforms['scanlineIntensity'].value = 0.08;
    this.hologramPass.uniforms['glitchIntensity'].value = 0.01;
    this.composer.addPass(this.hologramPass);
  }

  private buildCommandCenter() {
    this.createGridFloor();
    this.createCentralVault();
    this.createMoneyTowers();
    this.createEnergyBeams();
    this.createDataParticles();
    this.createHolographicRings();
    this.createScanBeam();
    this.createAmbientParticles();
  }

  private createGridFloor() {
    this.gridFloor = new THREE.Group();

    // Main grid
    const gridSize = 60;
    const gridDivisions = 60;
    const gridMaterial = new THREE.LineBasicMaterial({ 
      color: 0xff3232, 
      transparent: true, 
      opacity: 0.15 
    });

    // Horizontal lines
    for (let i = -gridDivisions / 2; i <= gridDivisions / 2; i++) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-gridSize / 2, 0, i),
        new THREE.Vector3(gridSize / 2, 0, i),
      ]);
      const line = new THREE.Line(geometry, gridMaterial);
      this.gridFloor.add(line);
    }

    // Vertical lines
    for (let i = -gridDivisions / 2; i <= gridDivisions / 2; i++) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(i, 0, -gridSize / 2),
        new THREE.Vector3(i, 0, gridSize / 2),
      ]);
      const line = new THREE.Line(geometry, gridMaterial);
      this.gridFloor.add(line);
    }

    // Glowing center cross
    const crossMaterial = new THREE.LineBasicMaterial({ 
      color: 0xff3232, 
      transparent: true, 
      opacity: 0.8 
    });
    
    const crossGeo1 = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-gridSize / 2, 0.01, 0),
      new THREE.Vector3(gridSize / 2, 0.01, 0),
    ]);
    const crossGeo2 = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.01, -gridSize / 2),
      new THREE.Vector3(0, 0.01, gridSize / 2),
    ]);
    
    this.gridFloor.add(new THREE.Line(crossGeo1, crossMaterial));
    this.gridFloor.add(new THREE.Line(crossGeo2, crossMaterial));

    // Concentric circles
    for (let r = 5; r <= 25; r += 5) {
      const circleGeo = new THREE.BufferGeometry();
      const circlePoints: THREE.Vector3[] = [];
      for (let a = 0; a <= Math.PI * 2; a += 0.05) {
        circlePoints.push(new THREE.Vector3(Math.cos(a) * r, 0.01, Math.sin(a) * r));
      }
      circleGeo.setFromPoints(circlePoints);
      const circleMat = new THREE.LineBasicMaterial({ 
        color: 0xff3232, 
        transparent: true, 
        opacity: 0.2 - (r * 0.005)
      });
      this.gridFloor.add(new THREE.Line(circleGeo, circleMat));
    }

    this.gridFloor.position.y = -2;
    this.scene.add(this.gridFloor);
  }

  private createCentralVault() {
    this.centralCore = new THREE.Group();

    // Outer shell - icosahedron
    const outerGeo = new THREE.IcosahedronGeometry(3, 1);
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0xff3232,
      metalness: 0.9,
      roughness: 0.1,
      transparent: true,
      opacity: 0.3,
      wireframe: true,
    });
    const outerShell = new THREE.Mesh(outerGeo, outerMat);
    this.centralCore.add(outerShell);

    // Inner core - dodecahedron
    const innerGeo = new THREE.DodecahedronGeometry(1.5, 0);
    const innerMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0xff3232,
      emissiveIntensity: 0.5,
      metalness: 1,
      roughness: 0,
      transparent: true,
      opacity: 0.9,
    });
    const innerCore = new THREE.Mesh(innerGeo, innerMat);
    this.centralCore.add(innerCore);

    // Energy rings
    for (let i = 0; i < 4; i++) {
      const ringGeo = new THREE.TorusGeometry(2 + i * 0.8, 0.03, 16, 100);
      const ringMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff3232 : 0x00ffcc,
        transparent: true,
        opacity: 0.6,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2 + (i * 0.3);
      ring.rotation.y = i * 0.5;
      this.centralCore.add(ring);
      (ring as any).rotationSpeed = 0.5 + i * 0.2;
    }

    // Floating data cubes around core
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const radius = 4.5;
      
      const cubeGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
      const cubeMat = new THREE.MeshPhysicalMaterial({
        color: 0x00ffcc,
        emissive: 0x00ffcc,
        emissiveIntensity: 0.3,
        metalness: 0.5,
        roughness: 0.2,
      });
      const cube = new THREE.Mesh(cubeGeo, cubeMat);
      cube.position.set(
        Math.cos(angle) * radius,
        Math.sin(i * 0.5) * 2,
        Math.sin(angle) * radius
      );
      (cube as any).orbitAngle = angle;
      (cube as any).orbitRadius = radius;
      (cube as any).orbitSpeed = 0.3 + Math.random() * 0.2;
      (cube as any).yOffset = Math.sin(i * 0.5) * 2;
      this.centralCore.add(cube);
    }

    this.centralCore.position.y = 3;
    this.scene.add(this.centralCore);
  }

  private createMoneyTowers() {
    const nodes: FlowNode[] = [
      { id: 'salary', name: 'Salary', type: 'income', value: 8500, color: '#00ff88' },
      { id: 'investments', name: 'Investments', type: 'income', value: 2200, color: '#00ffcc' },
      { id: 'freelance', name: 'Freelance', type: 'income', value: 1800, color: '#00ccff' },
      { id: 'main', name: 'Main Account', type: 'account', value: 12500, color: '#ff3232' },
      { id: 'savings', name: 'Savings', type: 'account', value: 8500, color: '#ff6644' },
      { id: 'housing', name: 'Housing', type: 'expense', value: 2800, color: '#ff4444' },
      { id: 'utilities', name: 'Utilities', type: 'expense', value: 450, color: '#ff6666' },
      { id: 'food', name: 'Food', type: 'expense', value: 1200, color: '#ff8888' },
      { id: 'transport', name: 'Transport', type: 'expense', value: 600, color: '#ffaaaa' },
      { id: 'entertainment', name: 'Entertainment', type: 'expense', value: 800, color: '#ffcccc' },
    ];

    const links: FlowLink[] = [
      { source: 'salary', target: 'main', value: 8500 },
      { source: 'investments', target: 'main', value: 2200 },
      { source: 'freelance', target: 'savings', value: 1800 },
      { source: 'main', target: 'savings', value: 4000 },
      { source: 'main', target: 'housing', value: 2800 },
      { source: 'main', target: 'utilities', value: 450 },
      { source: 'main', target: 'food', value: 1200 },
      { source: 'savings', target: 'transport', value: 600 },
      { source: 'savings', target: 'entertainment', value: 800 },
    ];

    // Position nodes using sankey layout
    const sankeyLayout = sankey<FlowNode, FlowLink>()
      .nodeId((d) => d.id)
      .nodeWidth(2)
      .nodePadding(3)
      .extent([[0, 0], [30, 15]]);

    const graph = sankeyLayout({
      nodes: nodes.map(d => ({ ...d })),
      links: links.map(d => ({ ...d })),
    });

    // Create towers at node positions
    graph.nodes.forEach((node: any, index) => {
      const tower = this.createHolographicTower(node, index);
      const x = (node.x0! + node.x1!) / 2 - 15;
      const z = (node.y0! + node.y1!) / 2 - 7.5;
      tower.position.set(x, 0, z);
      this.moneyTowers.push(tower);
      this.scene.add(tower);

      // Store node position for mini-map
      this.nodePositions.push({
        x: ((x + 15) / 30) * 100,
        y: ((z + 7.5) / 15) * 100,
        color: node.color,
      });

      // Create label
      this.createNodeLabel(node, new THREE.Vector3(x, 2 + node.value / 3000, z));
    });

    // Store graph for beam creation
    (this as any).flowGraph = graph;
  }

  private createHolographicTower(node: any, index: number): THREE.Group {
    const tower = new THREE.Group();
    const height = Math.max(1, node.value / 2000);
    const baseSize = 0.8;

    // Base platform
    const baseGeo = new THREE.CylinderGeometry(baseSize * 1.5, baseSize * 1.5, 0.2, 8);
    const baseMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(node.color),
      emissive: new THREE.Color(node.color),
      emissiveIntensity: 0.3,
      metalness: 0.8,
      roughness: 0.2,
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.1;
    tower.add(base);

    // Main tower body - stacked segments
    const segments = Math.ceil(height);
    for (let i = 0; i < segments; i++) {
      const segHeight = Math.min(1, height - i);
      const segGeo = new THREE.BoxGeometry(baseSize * 0.8, segHeight, baseSize * 0.8);
      const segMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(node.color),
        emissive: new THREE.Color(node.color),
        emissiveIntensity: 0.2 + (i * 0.1),
        metalness: 0.7,
        roughness: 0.3,
        transparent: true,
        opacity: 0.9 - (i * 0.1),
      });
      const segment = new THREE.Mesh(segGeo, segMat);
      segment.position.y = 0.5 + i + segHeight / 2;
      tower.add(segment);
    }

    // Holographic cap
    const capGeo = new THREE.OctahedronGeometry(baseSize * 0.5, 0);
    const capMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(node.color),
      emissiveIntensity: 0.8,
      metalness: 1,
      roughness: 0,
      transparent: true,
      opacity: 0.8,
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = height + 1.5;
    (cap as any).floatSpeed = 1 + Math.random() * 0.5;
    (cap as any).floatOffset = Math.random() * Math.PI * 2;
    (cap as any).baseY = height + 1.5;
    tower.add(cap);

    // Rotating ring around tower
    const ringGeo = new THREE.TorusGeometry(baseSize * 1.2, 0.02, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(node.color),
      transparent: true,
      opacity: 0.6,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = height / 2 + 0.5;
    (ring as any).rotationSpeed = 1 + Math.random() * 0.5;
    tower.add(ring);

    // Data particles rising from tower
    const particleCount = 30;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const color = new THREE.Color(node.color);
    
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * baseSize;
      positions[i * 3 + 1] = Math.random() * (height + 2);
      positions[i * 3 + 2] = (Math.random() - 0.5) * baseSize;
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    const particleMat = new THREE.PointsMaterial({
      size: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    });
    
    const particles = new THREE.Points(particleGeo, particleMat);
    (particles as any).towerHeight = height + 2;
    tower.add(particles);

    return tower;
  }

  private createNodeLabel(node: any, position: THREE.Vector3) {
    const label = document.createElement('div');
    label.className = 'node-label';
    label.innerHTML = `
      <div class="label-name">${node.name}</div>
      <div class="label-value">$${node.value.toLocaleString()}</div>
    `;
    this.labelsRef.nativeElement.appendChild(label);
    this.nodeLabels.push({ mesh: position.clone(), element: label });
  }

  private createEnergyBeams() {
    const graph = (this as any).flowGraph;
    if (!graph) return;

    graph.links.forEach((link: any) => {
      const sourceNode = graph.nodes.find((n: any) => n.id === link.source.id || n === link.source);
      const targetNode = graph.nodes.find((n: any) => n.id === link.target.id || n === link.target);
      
      if (!sourceNode || !targetNode) return;

      const sourceX = (sourceNode.x0! + sourceNode.x1!) / 2 - 15;
      const sourceZ = (sourceNode.y0! + sourceNode.y1!) / 2 - 7.5;
      const targetX = (targetNode.x0! + targetNode.x1!) / 2 - 15;
      const targetZ = (targetNode.y0! + targetNode.y1!) / 2 - 7.5;

      const sourceHeight = Math.max(1, sourceNode.value / 2000) + 1;
      const targetHeight = Math.max(1, targetNode.value / 2000) + 1;

      // Create curved path
      const midX = (sourceX + targetX) / 2;
      const midZ = (sourceZ + targetZ) / 2;
      const midY = Math.max(sourceHeight, targetHeight) + 3;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sourceX, sourceHeight, sourceZ),
        new THREE.Vector3(midX, midY, midZ),
        new THREE.Vector3(targetX, targetHeight, targetZ),
      ]);

      // Draw the beam path
      const pathGeo = new THREE.TubeGeometry(curve, 50, 0.05, 8, false);
      const pathMat = new THREE.MeshBasicMaterial({
        color: 0xff3232,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
      });
      const pathMesh = new THREE.Mesh(pathGeo, pathMat);
      this.scene.add(pathMesh);

      // Create animated energy particles along the beam
      const particleCount = 50;
      const positions = new Float32Array(particleCount * 3);
      const alphas = new Float32Array(particleCount);
      const particleColors = new Float32Array(particleCount * 3);
      
      for (let i = 0; i < particleCount; i++) {
        const t = i / particleCount;
        const point = curve.getPoint(t);
        positions[i * 3] = point.x;
        positions[i * 3 + 1] = point.y;
        positions[i * 3 + 2] = point.z;
        alphas[i] = 0;
        particleColors[i * 3] = 1;
        particleColors[i * 3 + 1] = 0.2;
        particleColors[i * 3 + 2] = 0.2;
      }

      const beamGeo = new THREE.BufferGeometry();
      beamGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      beamGeo.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
      beamGeo.setAttribute('customColor', new THREE.BufferAttribute(particleColors, 3));

      const beamMat = new THREE.ShaderMaterial({
        uniforms: {},
        vertexShader: EnergyBeamVertexShader,
        fragmentShader: EnergyBeamFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const beam = new THREE.Points(beamGeo, beamMat);
      this.scene.add(beam);
      this.energyBeams.push(beam);

      // Store animation data
      this.beamAnimations.push({
        points: beam,
        curve: curve,
        progress: Math.random(),
        speed: 0.3 + Math.random() * 0.3,
      });
    });
  }

  private createDataParticles() {
    const particleCount = 2000;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const radius = 5 + Math.random() * 30;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      const colorChoice = Math.random();
      if (colorChoice < 0.6) {
        colors[i * 3] = 1;
        colors[i * 3 + 1] = 0.2;
        colors[i * 3 + 2] = 0.2;
      } else if (colorChoice < 0.8) {
        colors[i * 3] = 0;
        colors[i * 3 + 1] = 1;
        colors[i * 3 + 2] = 0.8;
      } else {
        colors[i * 3] = 0;
        colors[i * 3 + 1] = 0.8;
        colors[i * 3 + 2] = 1;
      }

      sizes[i] = 0.05 + Math.random() * 0.1;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.PointsMaterial({
      size: 0.1,
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.dataParticles = new THREE.Points(geometry, material);
    this.scene.add(this.dataParticles);
  }

  private createHolographicRings() {
    // Large outer rings
    for (let i = 0; i < 3; i++) {
      const radius = 20 + i * 5;
      const ringGeo = new THREE.TorusGeometry(radius, 0.05, 8, 100);
      const ringMat = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0x00ffcc : 0xff3232,
        transparent: true,
        opacity: 0.3 - i * 0.05,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -1 + i * 0.5;
      (ring as any).rotationSpeed = (0.1 + i * 0.05) * (i % 2 === 0 ? 1 : -1);
      this.holoRings.push(ring);
      this.scene.add(ring);
    }
  }

  private createScanBeam() {
    // Rotating scan beam
    const beamGeo = new THREE.PlaneGeometry(40, 0.5);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff3232,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.scanBeam = new THREE.Mesh(beamGeo, beamMat);
    this.scanBeam.position.y = 5;
    this.scanBeam.rotation.x = Math.PI / 2;
    this.scene.add(this.scanBeam);
  }

  private createAmbientParticles() {
    // Floating dust particles for atmosphere
    const dustCount = 500;
    const dustGeo = new THREE.BufferGeometry();
    const dustPositions = new Float32Array(dustCount * 3);
    
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 60;
      dustPositions[i * 3 + 1] = Math.random() * 15;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    
    const dustMat = new THREE.PointsMaterial({
      size: 0.03,
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
    });
    
    const dust = new THREE.Points(dustGeo, dustMat);
    (dust as any).isDust = true;
    this.scene.add(dust);
  }

  private bindEvents() {
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('resize', this.onResize);
    
    // Click to toggle auto-orbit
    this.containerRef.nativeElement.addEventListener('click', () => {
      this.autoOrbit = !this.autoOrbit;
    });
  }

  private onMouseMove = (event: MouseEvent) => {
    const rect = this.containerRef.nativeElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  };

  private onResize = () => {
    const width = this.containerRef.nativeElement.clientWidth;
    const height = this.containerRef.nativeElement.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  };

  private transitionToMode(mode: string) {
    // Different camera positions and behaviors for each mode
    switch (mode) {
      case 'flow':
        this.targetCameraPos.set(0, 12, 25);
        break;
      case 'stream':
        this.targetCameraPos.set(20, 8, 20);
        break;
      case 'pulse':
        this.targetCameraPos.set(0, 25, 5);
        break;
      case 'orbit':
        this.autoOrbit = true;
        break;
    }
  }

  private animate() {
    this.animationId = requestAnimationFrame(() => this.animate());
    const delta = this.clock.getDelta();
    const elapsed = this.clock.getElapsedTime();

    // Update hologram shader
    this.hologramPass.uniforms['time'].value = elapsed;

    // Camera movement
    if (this.autoOrbit && this.activeMode === 'orbit') {
      this.cameraAngle += delta * 0.2;
      const radius = 30;
      this.targetCameraPos.x = Math.sin(this.cameraAngle) * radius;
      this.targetCameraPos.z = Math.cos(this.cameraAngle) * radius;
      this.targetCameraPos.y = 12 + Math.sin(this.cameraAngle * 0.5) * 5;
    } else {
      // Mouse parallax
      this.targetCameraPos.x = this.mouse.x * 5;
      this.targetCameraPos.y = 12 + this.mouse.y * 3;
    }

    this.camera.position.lerp(this.targetCameraPos, delta * 2);
    this.camera.lookAt(0, 3, 0);

    // Animate central core
    if (this.centralCore) {
      this.centralCore.rotation.y += delta * 0.3;
      this.centralCore.children.forEach((child: any) => {
        if (child.rotationSpeed) {
          child.rotation.z += delta * child.rotationSpeed;
        }
        if (child.orbitAngle !== undefined) {
          child.orbitAngle += delta * child.orbitSpeed;
          child.position.x = Math.cos(child.orbitAngle) * child.orbitRadius;
          child.position.z = Math.sin(child.orbitAngle) * child.orbitRadius;
          child.position.y = child.yOffset + Math.sin(elapsed + child.orbitAngle) * 0.5;
          child.rotation.x += delta * 2;
          child.rotation.y += delta * 1.5;
        }
      });
    }

    // Animate money towers
    this.moneyTowers.forEach((tower) => {
      tower.children.forEach((child: any) => {
        if (child.floatSpeed) {
          child.position.y = child.baseY + Math.sin(elapsed * child.floatSpeed + child.floatOffset) * 0.3;
          child.rotation.y += delta * 0.5;
        }
        if (child.rotationSpeed) {
          child.rotation.z += delta * child.rotationSpeed;
        }
        // Animate tower particles
        if (child instanceof THREE.Points && (child as any).towerHeight) {
          const positions = child.geometry.attributes['position'].array as Float32Array;
          for (let i = 0; i < positions.length; i += 3) {
            positions[i + 1] += delta * 0.5;
            if (positions[i + 1] > (child as any).towerHeight) {
              positions[i + 1] = 0;
            }
          }
          child.geometry.attributes['position'].needsUpdate = true;
        }
      });
    });

    // Animate energy beams
    this.beamAnimations.forEach((anim) => {
      anim.progress += delta * anim.speed;
      if (anim.progress > 1) anim.progress = 0;

      const positions = anim.points.geometry.attributes['position'].array as Float32Array;
      const alphas = anim.points.geometry.attributes['alpha'].array as Float32Array;
      const count = positions.length / 3;

      for (let i = 0; i < count; i++) {
        const particleProgress = (anim.progress + i / count) % 1;
        const point = anim.curve.getPoint(particleProgress);
        positions[i * 3] = point.x;
        positions[i * 3 + 1] = point.y;
        positions[i * 3 + 2] = point.z;
        
        // Fade in/out based on position in stream
        const fadeIn = Math.min(1, particleProgress * 5);
        const fadeOut = Math.min(1, (1 - particleProgress) * 5);
        alphas[i] = fadeIn * fadeOut * 0.8;
      }

      anim.points.geometry.attributes['position'].needsUpdate = true;
      anim.points.geometry.attributes['alpha'].needsUpdate = true;
    });

    // Animate data particles
    if (this.dataParticles) {
      this.dataParticles.rotation.y += delta * 0.05;
      const positions = this.dataParticles.geometry.attributes['position'].array as Float32Array;
      for (let i = 0; i < positions.length; i += 3) {
        positions[i + 1] += delta * 0.2;
        if (positions[i + 1] > 10) {
          positions[i + 1] = -10;
        }
      }
      this.dataParticles.geometry.attributes['position'].needsUpdate = true;
    }

    // Animate holo rings
    this.holoRings.forEach((ring: any) => {
      ring.rotation.z += delta * ring.rotationSpeed;
    });

    // Animate scan beam
    if (this.scanBeam) {
      this.scanBeam.rotation.z += delta * 0.5;
      (this.scanBeam.material as THREE.MeshBasicMaterial).opacity = 0.15 + Math.sin(elapsed * 2) * 0.1;
    }

    // Animate grid pulse
    if (this.gridFloor) {
      this.gridFloor.children.forEach((child, i) => {
        if (child instanceof THREE.Line && i % 5 === 0) {
          const mat = child.material as THREE.LineBasicMaterial;
          mat.opacity = 0.15 + Math.sin(elapsed * 2 + i * 0.1) * 0.05;
        }
      });
    }

    // Update 3D labels
    this.updateLabels();

    // Render
    this.composer.render();
  }

  private updateLabels() {
    const width = this.containerRef.nativeElement.clientWidth;
    const height = this.containerRef.nativeElement.clientHeight;

    this.nodeLabels.forEach(({ mesh, element }) => {
      const projected = mesh.clone().project(this.camera);
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-(projected.y * 0.5) + 0.5) * height;

      // Check if in front of camera
      const visible = projected.z < 1;
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
      element.classList.toggle('visible', visible);
    });
  }
}
