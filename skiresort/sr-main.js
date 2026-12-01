import * as THREE from 'three';
import { buildProps } from './sr-props.js';
import { OrbitCam, OVERVIEW } from './sr-camera.js';
import { buildLifts } from './sr-lifts.js';
import { buildEnv } from './sr-env.js';
import { buildBuildings } from './sr-buildings.js';
import { buildWorld, buildPaths } from './sr-world.js';
import { buildTerrain, recolor, WATER_Y, X0, X1, Z0, Z1 } from './sr-terrain.js';
const $ = id => document.getElementById(id);
const cv = $('c'), renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(45, 1, 1, 2400);
const T = buildTerrain(); const t0 = performance.now(); recolor(T, new URLSearchParams(location.search).get('season') || 'winter', 0, T.geo.attributes.color.array); T.geo.attributes.color.needsUpdate = true;
const terr = new THREE.Mesh(T.geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); terr.receiveShadow = true; terr.castShadow = true; scene.add(terr);
const wat = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4f93b8, transparent: true, opacity: .85 })); wat.position.set(0, -60, 0);
const paths = buildPaths(T), W = buildWorld(T, paths, scene); const B_ = buildBuildings(T, scene); const B = B_; const LI = buildLifts(T, scene); const SEAS = new URLSearchParams(location.search).get('season') || 'winter'; 
const E = buildEnv(T, scene, renderer, W, B_, { quality: 1 }); const PR = buildProps(T, paths, scene, B_); E.lampMat = PR.lampMat; E.onSeason = s => PR.applySeason(s); E.setSeason(SEAS); { const q = new URLSearchParams(location.search); if (q.get('time')) { E.setTime(q.get('time')); E.hour = E.hourTarget ?? E.hour; E.hourTarget = null; } if (q.get('wx')) { E.setWeather(q.get('wx')); const w = E.tgt; E.cloud = w.cloud; E.precip = w.precip; E.fog = w.fog; E.wind = w.wind; } }
const OC = new OrbitCam(cam, cv, T); const S = OC.t;
function place_() { const cp = Math.cos(S.pitch); cam.position.set(S.tx + Math.sin(S.yaw) * cp * S.dist, S.ty + Math.sin(S.pitch) * S.dist, S.tz + Math.cos(S.yaw) * cp * S.dist); cam.lookAt(S.tx, S.ty, S.tz); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
window.SR = { OC, PR, E, LI, B, W, paths, S, T, renderer, scene, cam, place: () => {} };
let tm = 0; renderer.setAnimationLoop(() => { tm += 0.016; W.update(0.016, tm); LI.update(0.016, tm); OC.update(0.016); E.viewDist = OC.c.dist; E.update(0.016, tm, new THREE.Vector3(OC.c.tx, OC.c.ty, OC.c.tz)); PR.update(0.016, tm, E.warm, E.season); renderer.render(scene, cam); });
$('load').classList.add('done');
