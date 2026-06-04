"use client";

import Link from "next/link";
import { BadgeCheck, ExternalLink, Github, ShieldCheck, Star, Store, Zap } from "lucide-react";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { LogoMark } from "@/components/logo-mark";

const featuredSources = [
  {
    title: "Arc Launch Config",
    tag: "Config",
    price: "3.5 USDC",
    views: "1.2K",
    description: "A compact deployment config template for Arc Testnet apps.",
  },
  {
    title: "Wallet Checkout Snippet",
    tag: "React",
    price: "5 USDC",
    views: "840",
    description: "A small wagmi/viem checkout snippet for native USDC payments.",
  },
  {
    title: "Inline License Header",
    tag: "Solidity",
    price: "2 USDC",
    views: "620",
    description: "Reusable source header for paid snippets and on-chain purchase proof.",
  },
];

const faqs = [
  {
    question: "Why are files limited to 5 MB?",
    answer: "Files are encrypted in the browser, stored in a private Blob store, and represented on-chain by compact metadata and hashes.",
  },
  {
    question: "What do buyers receive?",
    answer: "After purchase, buyers sign a wallet message to unlock a buyer-bound license key and decrypt the file in the browser.",
  },
  {
    question: "Which payment asset is used?",
    answer: "The marketplace uses Arc native USDC via msg.value with 18 decimals.",
  },
];

export function ThreeDashboard() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07110f);

    const camera = new THREE.PerspectiveCamera(54, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(0, 1.1, 6.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xbdeee0, 1.8);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(0x47f0bd, 54, 18);
    keyLight.position.set(-3.2, 4, 4);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xffd166, 34, 15);
    rimLight.position.set(3, 2.4, -2.5);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    const ringMaterial = new THREE.MeshStandardMaterial({
      color: 0x0f7f68,
      emissive: 0x063b32,
      metalness: 0.7,
      roughness: 0.28,
    });
    const ring = new THREE.Mesh(new THREE.TorusKnotGeometry(1.35, 0.18, 180, 18), ringMaterial);
    group.add(ring);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.82, 2),
      new THREE.MeshStandardMaterial({
        color: 0xf7f7f4,
        emissive: 0x123e35,
        metalness: 0.35,
        roughness: 0.2,
      })
    );
    group.add(core);

    const sourceLines = new THREE.Group();
    const lineMaterial = new THREE.MeshStandardMaterial({
      color: 0x9ff5d0,
      emissive: 0x166b55,
      metalness: 0.1,
      roughness: 0.4,
    });
    for (let i = 0; i < 22; i += 1) {
      const width = 0.35 + ((i * 37) % 100) / 110;
      const line = new THREE.Mesh(new THREE.BoxGeometry(width, 0.018, 0.018), lineMaterial);
      const side = i % 2 === 0 ? -1 : 1;
      line.position.set(side * (1.65 + (i % 4) * 0.18), 1.7 - i * 0.16, -0.65 + (i % 5) * 0.06);
      line.rotation.y = side * 0.35;
      sourceLines.add(line);
    }
    group.add(sourceLines);

    const particlesGeometry = new THREE.BufferGeometry();
    const particleCount = 520;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const radius = 2.4 + Math.random() * 4.6;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 5.2;
      positions[i * 3] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * radius;
    }
    particlesGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      particlesGeometry,
      new THREE.PointsMaterial({
        color: 0x61e6bd,
        size: 0.035,
        transparent: true,
        opacity: 0.7,
      })
    );
    scene.add(particles);

    const grid = new THREE.GridHelper(12, 36, 0x1d806b, 0x123630);
    grid.position.y = -2.05;
    scene.add(grid);

    const clock = new THREE.Clock();
    let frameId = 0;

    function resize() {
      if (!mount) return;
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    }

    function animate() {
      const elapsed = clock.getElapsedTime();
      group.rotation.y = elapsed * 0.24;
      group.rotation.x = Math.sin(elapsed * 0.45) * 0.12;
      ring.rotation.z = elapsed * 0.42;
      core.rotation.y = -elapsed * 0.32;
      sourceLines.rotation.z = Math.sin(elapsed * 0.8) * 0.05;
      particles.rotation.y = -elapsed * 0.04;
      camera.position.x = Math.sin(elapsed * 0.22) * 0.32;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(animate);
    }

    window.addEventListener("resize", resize);
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      ring.geometry.dispose();
      core.geometry.dispose();
      particlesGeometry.dispose();
      ringMaterial.dispose();
      lineMaterial.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <main className="dashboard-page">
      <section className="dashboard-hero">
        <div ref={mountRef} className="dashboard-canvas" data-testid="dashboard-three-canvas" />
        <section className="dashboard-content">
          <div className="dashboard-nav">
            <LogoMark tone="light" />
            <Link className="button ghost dashboard-nav-button" href="/marketplace">
              <Store size={17} />
              Marketplace
            </Link>
          </div>
          <div className="dashboard-copy">
            <p className="dashboard-kicker">Trusted source marketplace on Arc</p>
            <h1>Buy and sell compact source files with native USDC.</h1>
            <p>
              market-source-arc turns small scripts, configs, snippets, and templates into verifiable Arc Testnet listings.
              Files are encrypted off-chain, while purchase proof, file hashes, and seller balances stay verifiable on-chain.
            </p>
            <div className="dashboard-rating" aria-label="Marketplace rating">
              <span className="stars">
                <Star size={18} fill="currentColor" />
                <Star size={18} fill="currentColor" />
                <Star size={18} fill="currentColor" />
                <Star size={18} fill="currentColor" />
                <Star size={18} fill="currentColor" />
              </span>
              <strong>4.8/5</strong>
              <span>developer trust score</span>
            </div>
            <div className="dashboard-actions">
              <Link className="button dashboard-primary" href="/marketplace">
                <Store size={18} />
                Start Marketplace
              </Link>
              <a className="button secondary dashboard-outline" href="https://testnet.arcscan.app/address/0xBfc60B38fb89Aa828DF7Ff36597cDc3A4A21f62A" target="_blank" rel="noreferrer">
                <ExternalLink size={17} />
                View Contract
              </a>
            </div>
            <div className="dashboard-metrics">
              <span><ShieldCheck size={16} /> Arc Testnet</span>
              <span><Zap size={16} /> Native USDC</span>
              <span><BadgeCheck size={16} /> 5 MB encrypted files</span>
            </div>
            <div className="founder-links" aria-label="Founder links">
              <a className="button ghost dashboard-founder" href="https://x.com/Hugh_0x" target="_blank" rel="noreferrer">
                <ExternalLink size={17} />
                Founder: Hugh_0x
              </a>
              <a className="button ghost dashboard-founder" href="https://github.com/hieuwb" target="_blank" rel="noreferrer">
                <Github size={17} />
                GitHub: hieuwb
              </a>
            </div>
          </div>
        </section>
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-header">
          <p className="dashboard-kicker">Featured products</p>
          <h2>Source assets ready for the marketplace.</h2>
        </div>
        <div className="featured-grid">
          {featuredSources.map((source) => (
            <article className="featured-card" key={source.title}>
              <div className="featured-card-top">
                <span className="featured-tag">{source.tag}</span>
                <span className="featured-views">{source.views} views</span>
              </div>
              <h3>{source.title}</h3>
              <p>{source.description}</p>
              <div className="featured-footer">
                <strong>{source.price}</strong>
                <Link href="/marketplace">Trade</Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="dashboard-section dashboard-faq">
        <div className="dashboard-section-header">
          <p className="dashboard-kicker">FAQ</p>
          <h2>Built for small, verifiable source commerce.</h2>
        </div>
        <div className="faq-grid">
          {faqs.map((item) => (
            <article className="faq-item" key={item.question}>
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="dashboard-footer">
        <LogoMark tone="light" />
        <div className="footer-links">
          <Link href="/marketplace">Marketplace</Link>
          <a href="https://x.com/Hugh_0x" target="_blank" rel="noreferrer">
            X
          </a>
          <a href="https://github.com/hieuwb" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </footer>
    </main>
  );
}
