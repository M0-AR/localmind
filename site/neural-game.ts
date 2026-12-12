import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

const AMBER = 0xefb45d
const TEAL = 0x6cc9b6
const PLUM = 0xc6a0e6
const SHELLS = [8, 14, 20, 26, 30, 22]
const SHELL_RADII = [1.0, 1.75, 2.45, 3.05, 3.55, 3.95]
const COLORS = [AMBER, AMBER, TEAL, TEAL, PLUM, AMBER]
const SHELL_REVEAL = [0, 1, 2, 3, 4, 5, 5]

interface NodeInfo {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>
  shell: number
  baseScale: number
  phase: number
}

interface ShellLine {
  line: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>
  shell: number
  baseOpacity: number
}

interface Pulse {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
  start: THREE.Vector3
  end: THREE.Vector3
  life: number
  age: number
}

interface NeuralGameOptions {
  canvas: HTMLCanvasElement
  onNodeClick?: (shell: number) => void
  onNodeHover?: (shell: number | null, x: number, y: number) => void
  reducedMotion?: boolean
}

function fibonacciPoint(index: number, count: number, radius: number, offset: number): THREE.Vector3 {
  const y = 1 - (index / Math.max(1, count - 1)) * 2
  const ring = Math.sqrt(Math.max(0, 1 - y * y))
  const theta = index * 2.399963229728653 + offset
  return new THREE.Vector3(Math.cos(theta) * ring * radius, y * radius, Math.sin(theta) * ring * radius)
}

function glowTexture(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)')
    gradient.addColorStop(0.16, 'rgba(255,255,255,0.55)')
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.08)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export class NeuralGame {
  private readonly canvas: HTMLCanvasElement
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80)
  private readonly renderer: THREE.WebGLRenderer
  private readonly composer: EffectComposer
  private readonly bloom: UnrealBloomPass
  private readonly controls: OrbitControls
  private readonly group = new THREE.Group()
  private readonly nodes: NodeInfo[] = []
  private readonly shellLines: ShellLine[] = []
  private readonly pulses: Pulse[] = []
  private readonly timer = new THREE.Timer()
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2(10, 10)
  private readonly glow = glowTexture()
  private readonly onNodeClick?: (shell: number) => void
  private readonly onNodeHover?: (shell: number | null, x: number, y: number) => void
  private readonly resizeObserver: ResizeObserver
  private readonly intersectionObserver: IntersectionObserver
  private readonly shield: THREE.Group
  private readonly core: THREE.Mesh
  private readonly coreLight: THREE.PointLight
  private readonly reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  private chapter = 0
  private reducedMotion: boolean
  private hovered: NodeInfo | null = null
  private visible = true
  private disposed = false
  private compressUntil = 0

  constructor(options: NeuralGameOptions) {
    this.canvas = options.canvas
    this.onNodeClick = options.onNodeClick
    this.onNodeHover = options.onNodeHover
    this.reducedMotion = options.reducedMotion ?? this.reducedQuery.matches

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.camera.position.set(0.4, 1.9, 11.6)
    this.scene.fog = new THREE.FogExp2(0x0b0a08, 0.027)

    this.controls = new OrbitControls(this.camera, this.canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.055
    this.controls.enablePan = false
    this.controls.minDistance = 6.2
    this.controls.maxDistance = 17
    this.controls.autoRotate = !this.reducedMotion
    this.controls.autoRotateSpeed = 0.42
    this.controls.target.set(0, 0, 0)

    this.scene.add(new THREE.AmbientLight(0x7a6a50, 0.55))
    const key = new THREE.PointLight(AMBER, 90, 26, 2)
    key.position.set(3.5, 4.5, 5)
    this.scene.add(key)
    const rim = new THREE.PointLight(TEAL, 55, 24, 2)
    rim.position.set(-4.5, -1.5, -4)
    this.scene.add(rim)
    this.coreLight = new THREE.PointLight(AMBER, 18, 12, 2)
    this.scene.add(this.coreLight)

    this.group.rotation.z = -0.06
    this.scene.add(this.group)

    this.core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshBasicMaterial({ color: AMBER, wireframe: true, transparent: true, opacity: 0.7 }),
    )
    this.group.add(this.core)

    const coreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glow, color: AMBER, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    coreGlow.scale.set(2.8, 2.8, 1)
    this.group.add(coreGlow)

    this.shield = this.buildShield()
    this.shield.visible = false
    this.group.add(this.shield)

    this.buildNetwork()
    this.buildCage()
    this.buildStars()
    this.buildFloor()

    const renderPass = new RenderPass(this.scene, this.camera)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.82, 0.7, 0.18)
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(renderPass)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas)
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting)
        this.syncLoop()
      },
      { threshold: 0.03 },
    )
    this.intersectionObserver.observe(this.canvas)

    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerleave', this.onPointerLeave)
    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    document.addEventListener('visibilitychange', this.onVisibility)
    this.reducedQuery.addEventListener('change', this.onReducedChange)

    this.resize()
    this.setChapter(0, false)
    this.syncLoop()
  }

  setChapter(index: number, animate = true): void {
    this.chapter = Math.max(0, Math.min(6, Math.round(index)))
    const revealed = SHELL_REVEAL[this.chapter] ?? 5
    for (const node of this.nodes) {
      node.mesh.userData.target = node.shell <= revealed ? 1 : 0
      if (!animate) node.mesh.scale.setScalar(node.shell <= revealed ? node.baseScale : 0.0001)
      node.mesh.visible = node.shell <= revealed
    }
    for (const entry of this.shellLines) {
      entry.baseOpacity = entry.shell <= revealed ? (entry.shell === revealed ? 0.42 : 0.13) : 0
      if (!animate) entry.line.material.opacity = entry.baseOpacity
    }
    this.shield.visible = this.chapter >= 6
    if (this.chapter >= 6) this.celebrate()
    if (this.chapter === 4) this.compressUntil = performance.now() + 1200
  }

  celebrate(): void {
    this.emitPulses(18)
    this.shield.visible = true
    if (this.reducedMotion) return
    this.group.scale.setScalar(1)
    this.bloom.strength = 1.6
    window.setTimeout(() => {
      this.bloom.strength = 0.82
    }, 850)
  }

  emitToken(): void {
    this.emitPulses(9)
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value
    this.controls.autoRotate = !value
    this.syncLoop()
  }

  private buildNetwork(): void {
    const shellNodes: NodeInfo[][] = []

    for (let shell = 0; shell < SHELLS.length; shell += 1) {
      const count = SHELLS[shell] ?? 0
      const radius = SHELL_RADII[shell] ?? 1
      const color = COLORS[shell] ?? AMBER
      const offset = shell * 0.77
      const current: NodeInfo[] = []
      for (let index = 0; index < count; index += 1) {
        const point = fibonacciPoint(index, count, radius, offset)
        point.y *= shell === 0 ? 0.82 : 1
        const material = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.25,
          roughness: 0.28,
          metalness: 0.18,
        })
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), material)
        mesh.position.copy(point)
        mesh.scale.setScalar(0.0001)
        mesh.visible = false
        mesh.userData.target = 0
        mesh.userData.shell = shell
        this.group.add(mesh)
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
        )
        halo.scale.set(0.44, 0.44, 1)
        mesh.add(halo)
        const info: NodeInfo = {
          mesh,
          shell,
          baseScale: shell === 0 ? 1.05 : 1,
          phase: Math.random() * Math.PI * 2,
        }
        this.nodes.push(info)
        current.push(info)
      }
      shellNodes.push(current)
    }

    for (let shell = 0; shell < shellNodes.length; shell += 1) {
      const current = shellNodes[shell] ?? []
      const previous = shell > 0 ? (shellNodes[shell - 1] ?? []) : []
      const positions: number[] = []
      for (let index = 0; index < current.length; index += 1) {
        const node = current[index]
        if (!node) continue
        const next = current[(index + 1) % current.length]
        if (next) positions.push(...node.mesh.position.toArray(), ...next.mesh.position.toArray())
        if (previous.length) {
          const targets = [previous[index % previous.length], previous[(index + 3) % previous.length]]
          for (const target of targets) {
            if (target) positions.push(...node.mesh.position.toArray(), ...target.mesh.position.toArray())
          }
        }
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      const material = new THREE.LineBasicMaterial({
        color: COLORS[shell] ?? AMBER,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const line = new THREE.LineSegments(geometry, material)
      this.group.add(line)
      this.shellLines.push({ line, shell, baseOpacity: 0 })
    }
  }

  private buildCage(): void {
    const cage = new THREE.Group()
    const mat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.08, wireframe: true })
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(4.28, 22, 16), mat)
    cage.add(sphere)

    const ringMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.2 })
    for (const data of [
      { y: -3.9, r: 2.1 },
      { y: 0, r: 4.25 },
      { y: 3.9, r: 2.1 },
    ]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(data.r, 0.012, 6, 120), ringMat)
      ring.rotation.x = Math.PI / 2
      ring.position.y = data.y
      cage.add(ring)
    }

    const handle = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.038, 8, 90, Math.PI), ringMat)
    handle.position.y = 4.28
    handle.rotation.z = Math.PI
    cage.add(handle)

    for (const rotation of [0, Math.PI / 2]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.012, 6, 150, Math.PI), ringMat)
      arc.position.y = 0
      arc.rotation.y = rotation
      cage.add(arc)
    }
    this.group.add(cage)
  }

  private buildShield(): THREE.Group {
    const group = new THREE.Group()
    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.15, 1),
      new THREE.MeshBasicMaterial({ color: TEAL, wireframe: true, transparent: true, opacity: 0.13 }),
    )
    group.add(shell)
    const inner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4.55, 1),
      new THREE.MeshBasicMaterial({ color: AMBER, wireframe: true, transparent: true, opacity: 0.06 }),
    )
    group.add(inner)
    return group
  }

  private buildStars(): void {
    const positions: number[] = []
    for (let index = 0; index < 720; index += 1) {
      const radius = 9 + Math.random() * 23
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      positions.push(
        Math.sin(phi) * Math.cos(theta) * radius,
        Math.cos(phi) * radius * 0.8,
        Math.sin(phi) * Math.sin(theta) * radius,
      )
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    const material = new THREE.PointsMaterial({
      color: 0xd9c8aa,
      size: 0.035,
      transparent: true,
      opacity: 0.55,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.scene.add(new THREE.Points(geometry, material))
  }

  private buildFloor(): void {
    const ringMat = new THREE.MeshBasicMaterial({
      color: AMBER,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.7, 3.73, 120), ringMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = -4.45
    this.group.add(ring)
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(3.68, 96),
      new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.018, side: THREE.DoubleSide, depthWrite: false }),
    )
    disc.rotation.x = -Math.PI / 2
    disc.position.y = -4.45
    this.group.add(disc)
  }

  private emitPulses(count: number): void {
    const pulseGeometry = new THREE.SphereGeometry(0.045, 8, 8)
    for (let index = 0; index < count; index += 1) {
      const shell = 1 + Math.floor(Math.random() * (SHELLS.length - 1))
      const innerShell = Math.max(0, shell - 1)
      const from = fibonacciPoint(Math.floor(Math.random() * (SHELLS[innerShell] ?? 1)), SHELLS[innerShell] ?? 1, SHELL_RADII[innerShell] ?? 1, innerShell * 0.77)
      const to = fibonacciPoint(Math.floor(Math.random() * (SHELLS[shell] ?? 1)), SHELLS[shell] ?? 1, SHELL_RADII[shell] ?? 1, shell * 0.77)
      const material = new THREE.MeshBasicMaterial({
        color: index % 3 === 0 ? TEAL : AMBER,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(pulseGeometry, material)
      mesh.position.copy(from)
      this.group.add(mesh)
      this.pulses.push({ mesh, start: from.clone(), end: to.clone(), life: 1.6 + Math.random() * 0.7, age: 0 })
    }
  }

  private onPointerMove = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const visible = this.nodes.filter((node) => node.mesh.visible)
    const hit = this.raycaster.intersectObjects(visible.map((node) => node.mesh), false)[0]
    const next = hit ? (visible.find((node) => node.mesh === hit.object) ?? null) : null
    this.hovered = next
    this.canvas.style.cursor = next ? 'pointer' : 'grab'
    this.onNodeHover?.(next?.shell ?? null, event.clientX, event.clientY)
  }

  private onPointerLeave = (): void => {
    this.hovered = null
    this.canvas.style.cursor = 'grab'
    this.onNodeHover?.(null, 0, 0)
  }

  private onPointerDown = (): void => {
    if (!this.hovered) return
    this.onNodeClick?.(this.hovered.shell)
    this.emitToken()
  }

  private onVisibility = (): void => {
    this.syncLoop()
  }

  private onReducedChange = (event: MediaQueryListEvent): void => {
    this.setReducedMotion(event.matches)
  }

  private syncLoop(): void {
    if (this.disposed) return
    const shouldRun = this.visible && document.visibilityState === 'visible'
    this.renderer.setAnimationLoop(shouldRun ? this.animate : null)
  }

  private resize(): void {
    const parent = this.canvas.parentElement
    if (!parent) return
    const width = Math.max(1, parent.clientWidth)
    const height = Math.max(1, parent.clientHeight)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(width, height, false)
    this.composer.setSize(width, height)
    this.bloom.setSize(width, height)
  }

  private animate = (): void => {
    this.timer.update()
    const delta = Math.min(this.timer.getDelta(), 0.05)
    const time = this.timer.getElapsed()
    const compressed = performance.now() < this.compressUntil
    const motion = this.reducedMotion ? 0.18 : 1

    this.controls.update()

    for (const node of this.nodes) {
      const target = Number(node.mesh.userData.target ?? 0)
      const hover = this.hovered === node ? 1.22 : 1
      const compression = compressed && node.shell > 2 ? 0.82 : 1
      const goal = target > 0 ? node.baseScale * hover * compression : 0.0001
      const current = node.mesh.scale.x
      const next = THREE.MathUtils.lerp(current, goal, 1 - Math.pow(0.001, delta))
      node.mesh.scale.setScalar(next)
      node.mesh.visible = next > 0.002
      node.mesh.material.emissiveIntensity = target > 0
        ? 0.28 + Math.sin(time * 1.5 + node.phase) * 0.16 * motion + (node.shell === this.chapter ? 0.4 : 0)
        : 0.1
    }

    for (const entry of this.shellLines) {
      const goal = entry.shell <= (SHELL_REVEAL[this.chapter] ?? 5)
        ? entry.shell === (SHELL_REVEAL[this.chapter] ?? 5) ? 0.4 : entry.baseOpacity
        : 0
      entry.line.material.opacity = THREE.MathUtils.lerp(entry.line.material.opacity, goal, 0.08)
    }

    if (this.shield.visible) {
      this.shield.rotation.y += delta * 0.05 * motion
      this.shield.rotation.x = Math.sin(time * 0.2) * 0.05
    }

    this.group.rotation.y = Math.sin(time * 0.16) * 0.18 * motion
    this.core.rotation.y += delta * 0.35 * motion
    this.core.rotation.x += delta * 0.12 * motion
    this.core.scale.setScalar(1 + Math.sin(time * 2.2) * 0.06 * motion)
    this.coreLight.intensity = 16 + Math.sin(time * 2.2) * 5

    for (let index = this.pulses.length - 1; index >= 0; index -= 1) {
      const pulse = this.pulses[index]
      if (!pulse) continue
      pulse.age += delta
      const t = Math.min(1, pulse.age / pulse.life)
      const eased = 1 - Math.pow(1 - t, 3)
      pulse.mesh.position.lerpVectors(pulse.start, pulse.end, eased)
      pulse.mesh.material.opacity = Math.sin(t * Math.PI) * 0.95
      pulse.mesh.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.7)
      if (t >= 1) {
        this.group.remove(pulse.mesh)
        pulse.mesh.material.dispose()
        this.pulses.splice(index, 1)
      }
    }

    if (!this.reducedMotion) {
      this.group.position.y = Math.sin(time * 0.5) * 0.04
    }

    this.composer.render()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.renderer.setAnimationLoop(null)
    this.resizeObserver.disconnect()
    this.intersectionObserver.disconnect()
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.reducedQuery.removeEventListener('change', this.onReducedChange)
    this.timer.dispose()
    this.controls.dispose()
    this.composer.dispose()
    this.glow.dispose()
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.LineSegments) {
        object.geometry.dispose()
        const material = object.material
        if (Array.isArray(material)) material.forEach((entry) => entry.dispose())
        else material.dispose()
      }
    })
    this.renderer.dispose()
  }
}
