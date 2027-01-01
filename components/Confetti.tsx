import React, { useEffect, useRef } from 'react';

const Confetti: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles: Particle[] = [];
    const particleCount = 150;

    // Pairs of [FrontColor, BackColor] to simulate shiny metallic reflection
    const colorPairs = [
      ['#FFD700', '#DAA520'], // Gold / Dark Goldenrod
      ['#C0C0C0', '#808080'], // Silver / Gray
      ['#FF0000', '#8B0000'], // Red / Dark Red
      ['#00FF00', '#006400'], // Lime / Dark Green
      ['#00BFFF', '#00008B'], // Deep Sky Blue / Dark Blue
      ['#FF69B4', '#C71585'], // Hot Pink / Medium Violet Red
    ];

    class Particle {
      x: number;
      y: number;
      size: number;
      tilt: number;
      tiltAngle: number;
      tiltAngleIncrement: number;
      dx: number;
      dy: number;
      frontColor: string;
      backColor: string;
      wobble: number;
      wobbleIncrement: number;

      constructor() {
        this.x = Math.random() * canvas!.width;
        this.y = Math.random() * canvas!.height - canvas!.height;
        this.size = Math.random() * 8 + 8; // Bigger pieces
        this.tilt = Math.random() * 10 - 10;
        this.tiltAngle = 0;
        this.tiltAngleIncrement = Math.random() * 0.07 + 0.05;
        this.dx = (Math.random() - 0.5); // Slower horizontal drift
        this.dy = Math.random() * 3 + 2;  // Gravity
        
        const colorPair = colorPairs[Math.floor(Math.random() * colorPairs.length)];
        this.frontColor = colorPair[0];
        this.backColor = colorPair[1];
        
        this.wobble = Math.random() * 10;
        this.wobbleIncrement = Math.random() * 0.1 + 0.05;
      }

      update() {
        this.tiltAngle += this.tiltAngleIncrement;
        this.wobble += this.wobbleIncrement;
        
        this.y += this.dy;
        this.x += this.dx + Math.sin(this.wobble) * 0.5; // Gentle sway

        // Reset if off screen
        if (this.y > canvas!.height) {
          this.y = -20;
          this.x = Math.random() * canvas!.width;
        }
      }

      draw() {
        if (!ctx) return;
        
        // Simulate 3D rotation by changing height based on cosine of tilt
        // If cos is positive, show front; if negative, show back (darker)
        const tiltCos = Math.cos(this.tiltAngle);
        const height = this.size * tiltCos;
        
        ctx.beginPath();
        ctx.lineWidth = 0;
        
        // Switch colors based on rotation to simulate "shine" or "flash"
        ctx.fillStyle = tiltCos > 0 ? this.frontColor : this.backColor;
        
        // Draw a diamond/square shape that squashes vertically
        ctx.moveTo(this.x, this.y - height / 2); // Top
        ctx.lineTo(this.x + this.size / 2, this.y); // Right
        ctx.lineTo(this.x, this.y + height / 2); // Bottom
        ctx.lineTo(this.x - this.size / 2, this.y); // Left
        
        ctx.closePath();
        ctx.fill();
      }
    }

    for (let i = 0; i < particleCount; i++) {
      particles.push(new Particle());
    }

    let animationId: number;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.update();
        p.draw();
      });
      animationId = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-50"
    />
  );
};

export default Confetti;