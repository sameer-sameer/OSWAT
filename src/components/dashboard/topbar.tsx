"use client";

import { Bell, Search, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/5 bg-background/60 px-6 backdrop-blur-xl">
      <div className="flex flex-1 items-center gap-3">
        <Button variant="ghost" size="icon" className="lg:hidden">
          <Menu className="h-5 w-5" />
        </Button>
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Quick search: handle, IP, domain, hash…"
            className="pl-10 h-9"
          />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Badge variant="success" className="hidden md:inline-flex">
          <span className="mr-1 h-1.5 w-1.5 animate-pulse rounded-full bg-green-400" />
          All Systems Operational
        </Badge>
        <Button variant="ghost" size="icon">
          <Bell className="h-4 w-4" />
        </Button>
        <Avatar>
          <AvatarFallback>OP</AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
