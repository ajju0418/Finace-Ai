import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import * as THREE from 'three';

@Component({
  selector: 'app-financial-core',
  standalone: true,
  template: '<canvas #canvas aria-label="Interactive financial core visualization"></canvas>',
  styles: [':host{display:block;position:absolute;inset:0;overflow:hidden;border-radius:32px} canvas{width:100%;height:100%;display:block}']
})
export class FinancialCoreComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas', { static: true }) canvas!: ElementRef<HTMLCanvasElement>;
  private renderer?: THREE.WebGLRenderer;
  private frame = 0;
  private pointer = new THREE.Vector2();

  ngAfterViewInit(): void {
    const canvas = this.canvas.nativeElement;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    camera.position.z = 7;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.28, 5),
      new THREE.MeshPhysicalMaterial({ color: 0x17090d, emissive: 0xff173f, emissiveIntensity: 0.48, wireframe: true, transparent: true, opacity: 0.78 })
    );
    scene.add(core);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.018, 12, 160),
      new THREE.MeshBasicMaterial({ color: 0xff173f, transparent: true, opacity: 0.58 })
    );
    halo.rotation.x = Math.PI / 2.5;
    scene.add(halo);

    const positions = new Float32Array(420 * 3);
    for (let i = 0; i < positions.length; i += 3) {
      const radius = 2.2 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i + 2] = radius * Math.cos(phi);
    }
    const particles = new THREE.BufferGeometry();
    particles.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(particles, new THREE.PointsMaterial({ color: 0xff8ba0, size: 0.018, transparent: true, opacity: 0.62 }));
    scene.add(stars);

    canvas.addEventListener('pointermove', event => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.set((event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5);
    });
    const animate = () => {
      core.rotation.y += 0.0028;
      core.rotation.x += 0.0012;
      halo.rotation.z -= 0.002;
      stars.rotation.y += 0.00035;
      scene.rotation.y += (this.pointer.x * 0.24 - scene.rotation.y) * 0.025;
      scene.rotation.x += (-this.pointer.y * 0.15 - scene.rotation.x) * 0.025;
      this.renderer?.render(scene, camera);
      this.frame = requestAnimationFrame(animate);
    };
    animate();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.renderer?.dispose();
  }
}
