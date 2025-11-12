import { Button } from "@/components/ui/button";
import { Home, Hammer, Users, Menu } from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";

export function Header() {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/wizard", label: "Start Project", icon: Hammer },
    { href: "/contractors", label: "Find Contractors", icon: Users },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between px-6">
        <Link href="/">
          <a className="flex items-center gap-2 hover-elevate active-elevate-2 rounded-md px-3 py-2" data-testid="link-home">
            <Hammer className="h-6 w-6 text-primary" />
            <span className="font-serif text-xl font-semibold">RenovatieAI</span>
          </a>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <a data-testid={`link-nav-${item.label.toLowerCase().replace(' ', '-')}`}>
                  <Button
                    variant={isActive ? "secondary" : "ghost"}
                    className="gap-2"
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Button>
                </a>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Button className="hidden md:flex" data-testid="button-get-started">
            Get Started
          </Button>
          
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" data-testid="button-menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <div className="flex flex-col gap-4 mt-8">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link key={item.href} href={item.href}>
                      <a className="w-full" data-testid={`link-mobile-${item.label.toLowerCase().replace(' ', '-')}`}>
                        <Button variant="ghost" className="w-full justify-start gap-2">
                          <Icon className="h-4 w-4" />
                          {item.label}
                        </Button>
                      </a>
                    </Link>
                  );
                })}
                <Button className="w-full mt-4" data-testid="button-mobile-get-started">
                  Get Started
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
