import * as THREE from 'three';
import { buildTerrain, recolor, WATER_Y, X0, X1, Z0, Z1 } from './sr-terrain.js';
const $ = id => document.getElementById(id);
const cv = $('c'), renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9cfe6); scene.fog = new THREE.Fog(0xbcd8e8, 260, 900);
const cam = new THREE.PerspectiveCamera(45, 1, 1, 2400);
scene.add(new THREE.HemisphereLight(0xdcecff, 0x7d8a70, 1.0));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-200, 260, 140); scene.add(sun);
const T = buildTerrain(); const t0 = performance.now(); recolor(T, new URLSearchParams(location.search).get('season') || 'winter', 0, T.geo.attributes.color.array); T.geo.attributes.color.needsUpdate = true;
scene.add(new THREE.Mesh(T.geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
const wat = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4f93b8, transparent: true, opacity: .85 })); wat.position.set(0, WATER_Y, 0); scene.add(wat);
const S = { yaw: 0.35, pitch: 0.5, dist: 520, tx: 0, ty: 40, tz: -20 };
function place() { const cp = Math.cos(S.pitch); cam.position.set(S.tx + Math.sin(S.yaw) * cp * S.dist, S.ty + Math.sin(S.pitch) * S.dist, S.tz + Math.cos(S.yaw) * cp * S.dist); cam.lookAt(S.tx, S.ty, S.tz); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
window.SR = { S, T, renderer, scene, cam, place };
renderer.setAnimationLoop(() => { place(); renderer.render(scene, cam); });
$('load').classList.add('done');
