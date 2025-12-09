import * as THREE from 'three';
import React, { useRef, forwardRef, PropsWithChildren } from 'react';
import { Canvas, useFrame, ThreeElements, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { hslToHex } from '../utils/color';

// -- Custom Types --
interface ParticleData {
  velocity: [number, number, number];
  radius: number;
  color: string;
  emissiveIntensity: number;
  opacity: number;
  position: { x: number; y: number };
}

// -- Components --

// Individual Circle Mesh
const Circle = React.memo(forwardRef(
  (
    {
      children,
      emissiveIntensity = 1,
      opacity = 1,
      radius = 0.05,
      segments = 32,
      color = '#ff1050',
      ...props
    }: PropsWithChildren<
      {
        emissiveIntensity?: number;
        opacity?: number;
        radius?: number;
        segments?: number;
        color?: string;
      } & ThreeElements['mesh']
    >,
    ref: React.Ref<THREE.Mesh>
  ) => (
    <mesh ref={ref} {...props}>
      <circleGeometry args={[radius, segments]} />
      <meshPhongMaterial
        color={color}
        emissive={color}
        emissiveIntensity={emissiveIntensity}
        opacity={opacity}
        transparent
      />
      {children}
    </mesh>
  )
));

// Physics Constants
const GRAVITY = -0.015; // Increased gravity for realistic weight
const AIR_DRAG = 0.99; // Slight air resistance
const BOUNCE_FACTOR = 0.5; // How bouncy the floor is (0-1)
const GROUND_FRICTION = 0.7; // How slippery the floor is (0-1)
const BASE_SPEED = 0.2;

const lerp = (a: number, b: number, n: number) => (1 - n) * a + n * b;

// Helper: Generate particle state
const generateInitialVelocity = (energyModifier: number = 0): [number, number, number] => {
  // Higher energy = faster downward shot and more horizontal spread
  const spread = 0.15 + (energyModifier * 0.2); 
  const shotSpeed = BASE_SPEED + (energyModifier * 0.4); 
  
  return [
    (Math.random() - 0.5) * spread,  // X drift
    -Math.random() * shotSpeed - 0.05, // Y (ensure downward velocity)
    0,                              // Z
  ];
};

const generateParticle = (): ParticleData => {
  // Fire/Spark Colors (Red/Orange/Yellow)
  const hue = Math.random() * 50;
  const saturation = 90 + Math.random() * 10;
  const lightness = 50 + Math.random() * 40;

  return {
    velocity: [0, 0, 0],
    radius: lerp(0.01, 0.04, Math.random()),
    color: hslToHex(hue, saturation, lightness),
    emissiveIntensity: 0, // Start invisible
    opacity: 0,
    position: { x: 0, y: 10 }, // Start well above view
  };
};

interface ParticlesProps {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
}

const Particles = ({ analyserRef }: ParticlesProps) => {
  const particleQuantity = 650; 
  const { camera } = useThree();
  
  const groupRef = useRef<THREE.Group>(null);
  const particleShown = useRef<number>(0);
  
  // Audio data buffer
  const dataArray = useRef(new Uint8Array(128));

  // Initialize particles
  const particles = useRef<ParticleData[]>(
    Array.from({ length: particleQuantity }, () => generateParticle())
  );

  useFrame(() => {
    if (!groupRef.current) return;

    // 1. Get Audio Data
    let energy = 0;
    if (analyserRef.current) {
      analyserRef.current.getByteFrequencyData(dataArray.current);
      // Calculate average volume of lower frequencies (bass/kick)
      let sum = 0;
      const bassRange = 30; 
      for (let i = 0; i < bassRange; i++) {
        sum += dataArray.current[i];
      }
      const avg = sum / bassRange;
      energy = avg / 255; // Normalized 0.0 to 1.0
    }

    // 2. Control Spawn Rate based on Music
    const spawnRate = 2 + Math.floor(energy * 15);
    
    if (particleShown.current < particleQuantity) {
      particleShown.current += spawnRate;
      if(particleShown.current > particleQuantity) particleShown.current = particleQuantity;
    }

    // 3. Screen Dimensions for collision
    const pCamera = camera as THREE.PerspectiveCamera;
    const vFOV = THREE.MathUtils.degToRad(pCamera.fov);
    // @ts-ignore
    const worldHeight = 2 * Math.tan(vFOV / 2) * camera.position.z;
    // @ts-ignore
    const worldWidth = worldHeight * camera.aspect;
    const floorY = -worldHeight / 2; 

    // 4. Update each particle
    groupRef.current.children.forEach((mesh, index) => {
      const particleMesh = mesh as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhongMaterial>;
      
      // Skip not-yet-spawned particles
      if (index > particleShown.current) return;

      const pState = particles.current[index];

      // -- RESET / RESPAWN LOGIC --
      // Respawn if fully faded out
      if (particleMesh.material.opacity < 0.01) {
        
        // Spawn randomly across the top ("Waterfall")
        pState.position.x = (Math.random() - 0.5) * worldWidth;
        pState.position.y = worldHeight / 2 + 0.5 + Math.random(); // Staggered slightly above top
        
        // Reset Physics
        pState.velocity = generateInitialVelocity(energy); 
        
        // Reset Appearance
        particleMesh.material.emissiveIntensity = 2 + (energy * 3); 
        particleMesh.material.opacity = 1;
        
        // Randomize color slightly 
        const isHot = energy > 0.6;
        pState.color = isHot ? '#fff7d1' : hslToHex(Math.random() * 45, 90, 60);
        particleMesh.material.color.set(pState.color);
        particleMesh.material.emissive.set(pState.color);
      }

      // -- PHYSICS UPDATE --
      
      // 1. Apply Forces
      pState.velocity[1] += GRAVITY; // Gravity
      pState.velocity[0] *= AIR_DRAG; // Air Resistance

      // 2. Update Position
      pState.position.x += pState.velocity[0];
      pState.position.y += pState.velocity[1];

      // 3. Collision Detection
      if (pState.position.y <= floorY) {
        // HIT FLOOR
        pState.position.y = floorY;

        // Bounce (invert Y) with energy loss
        // Add slight randomness to bounce factor for realism
        const bounce = BOUNCE_FACTOR + (Math.random() * 0.2);
        pState.velocity[1] = -pState.velocity[1] * bounce;
        
        // Apply friction to X (sliding)
        pState.velocity[0] *= GROUND_FRICTION;

        // Stop micro-bouncing
        if (Math.abs(pState.velocity[1]) < 0.04) {
             pState.velocity[1] = 0;
        }

        // Extinguish (fade out faster on ground)
        particleMesh.material.emissiveIntensity *= 0.88; 
        particleMesh.material.opacity *= 0.88;

      } else {
        // IN AIR (fade out slowly)
        particleMesh.material.emissiveIntensity *= 0.98; 
        particleMesh.material.opacity *= 0.99;
      }

      // -- VISUAL UPDATE --
      // Stretch based on velocity
      const velMag = Math.sqrt(pState.velocity[0]**2 + pState.velocity[1]**2);
      
      // Scale: X is thin, Y is long based on speed. 
      particleMesh.scale.set(0.6, 1 + velMag * 20, 1);
      
      // Rotate to follow velocity direction
      // Only update rotation if moving, otherwise it snaps to 0 when stopped
      if (velMag > 0.01) {
        particleMesh.rotation.z = Math.atan2(pState.velocity[1], pState.velocity[0]) - Math.PI / 2;
      }

      particleMesh.position.set(pState.position.x, pState.position.y, 0);
    });
  });

  return (
    <group ref={groupRef}>
      {particles.current.map((p, i) => (
        <Circle
          key={i}
          radius={p.radius}
          color={p.color}
          opacity={0} // Start hidden, handled in useFrame
          emissiveIntensity={0}
          segments={6}
        />
      ))}
    </group>
  );
};

interface SparkSceneProps {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
}

export const SparkScene = ({ analyserRef }: SparkSceneProps) => {
  return (
    <div className="absolute inset-0 z-0 pointer-events-none">
      <Canvas camera={{ position: [0, 0, 10], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#050505']} />
        
        <ambientLight intensity={0.5} />
        
        <Particles analyserRef={analyserRef} />
        
        <EffectComposer enableNormalPass={false}>
          <Bloom 
            luminanceThreshold={0.1} 
            luminanceSmoothing={0.9} 
            height={300} 
            intensity={1.5} 
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
};
