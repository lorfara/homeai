import { Hammer } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Footer() {
  return (
    <footer className="border-t bg-muted/30 py-12">
      <div className="container px-6">
        <div className="grid md:grid-cols-4 gap-12 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Hammer className="h-6 w-6 text-primary" />
              <span className="font-serif text-xl font-semibold">RenovatieAI</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Transform your home with AI-powered design, accurate cost estimates, and trusted contractors.
            </p>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Platform</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/"><a className="text-muted-foreground hover:text-foreground transition-colors">How It Works</a></Link>
              </li>
              <li>
                <Link href="/wizard"><a className="text-muted-foreground hover:text-foreground transition-colors">Start Project</a></Link>
              </li>
              <li>
                <Link href="/contractors"><a className="text-muted-foreground hover:text-foreground transition-colors">Find Contractors</a></Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Support</h3>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="text-muted-foreground hover:text-foreground transition-colors">Help Center</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-foreground transition-colors">Contact Us</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-foreground transition-colors">Privacy Policy</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-foreground transition-colors">Terms of Service</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Newsletter</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Get renovation tips and inspiration
            </p>
            <div className="flex gap-2">
              <Input placeholder="Your email" type="email" data-testid="input-newsletter-email" />
              <Button data-testid="button-subscribe">Subscribe</Button>
            </div>
          </div>
        </div>

        <div className="border-t pt-8 text-center text-sm text-muted-foreground">
          <p>© 2025 RenovatieAI. All rights reserved. Made for the Netherlands market.</p>
        </div>
      </div>
    </footer>
  );
}
