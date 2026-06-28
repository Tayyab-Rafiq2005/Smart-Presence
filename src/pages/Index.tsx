import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '@/components/layout/Navbar';
import NeonButton from '@/components/ui/NeonButton';
import GlassCard from '@/components/ui/GlassCard';
import { Scan, Shield, Users, Zap, CheckCircle, Clock } from 'lucide-react';

const Index = () => {
  return (
    <div className="min-h-screen">
      <Navbar />
      
      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto text-center">
          <div className="relative inline-block mb-8">
            <div className="absolute inset-0 bg-primary/20 rounded-full blur-3xl animate-pulse" />
            <div className="relative w-24 h-24 mx-auto flex items-center justify-center glass-card rounded-full">
              <Scan className="w-12 h-12 text-primary" />
            </div>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-bold mb-6 animate-fade-in">
            <span className="gradient-text">Smart Presence</span>
          </h1>
          
          <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto mb-10 font-body animate-fade-in" style={{ animationDelay: '0.1s' }}>
            Next-generation face recognition attendance system for modern universities
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in" style={{ animationDelay: '0.2s' }}>
            <Link to="/signup">
              <NeonButton variant="primary" size="lg">
                Get Started
              </NeonButton>
            </Link>
            <Link to="/login">
              <NeonButton variant="outline" size="lg">
                Sign In
              </NeonButton>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <h2 className="text-3xl md:text-4xl font-display font-bold text-center mb-16 neon-text">
            Why Smart Presence?
          </h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: Scan, title: 'Face Recognition', desc: 'Advanced AI-powered face detection with liveness verification' },
              { icon: Zap, title: 'Real-time Updates', desc: 'Instant attendance tracking with live dashboard updates' },
              { icon: Shield, title: 'Secure & Private', desc: 'Enterprise-grade security with encrypted face data storage' },
            ].map((feature, i) => (
              <GlassCard key={i} hover className="text-center animate-fade-in" style={{ animationDelay: `${0.1 * i}s` }}>
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-primary/10 flex items-center justify-center">
                  <feature.icon className="w-8 h-8 text-primary" />
                </div>
                <h3 className="text-xl font-display font-semibold mb-3">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.desc}</p>
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { value: '99.9%', label: 'Accuracy' },
              { value: '<1s', label: 'Detection Time' },
              { value: '10K+', label: 'Students' },
              { value: '24/7', label: 'Availability' },
            ].map((stat, i) => (
              <GlassCard key={i} className="text-center">
                <p className="text-3xl md:text-4xl font-display font-bold neon-text mb-2">{stat.value}</p>
                <p className="text-muted-foreground font-body">{stat.label}</p>
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-4 border-t border-border/30">
        <div className="container mx-auto text-center text-muted-foreground">
          <p className="font-body">© 2024 Smart Presence. Built for the future of education.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
