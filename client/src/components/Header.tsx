import { Button } from "@/components/ui/button";
import { Hammer } from "lucide-react";
import { Link } from "wouter";

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2 hover-elevate active-elevate-2 rounded-md px-3 py-2" data-testid="link-home">
          <Hammer className="h-6 w-6 text-primary" />
          <span className="font-serif text-xl font-semibold">Home.ai</span>
        </Link>

        <Button className="hidden md:flex" data-testid="button-get-started">
          Get Started
        </Button>
      </div>
    </header>
  );
}
