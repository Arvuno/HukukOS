'use client';

import { ChevronDown, LogOut, User } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export function UserMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 px-2">
          <Avatar className="h-7 w-7">
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-sans">DK</AvatarFallback>
          </Avatar>
          <span className="hidden font-sans text-sm md:inline">Demo Kullanıcı</span>
          <ChevronDown className="hidden h-3 w-3 md:inline" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="font-sans">
        <DropdownMenuLabel>Demo hesabı</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled>
          <User className="mr-2 h-4 w-4" /> Profil (v0.3)
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <LogOut className="mr-2 h-4 w-4" /> Çıkış (v0.3)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
