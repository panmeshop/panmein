import { Settings, ChevronDown, CirclePlus, CircleMinus, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

export function AdminWalletActions({ onCredit, onDebit, onPassbook }: {
  onCredit: () => void;
  onDebit: () => void;
  onPassbook: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="border-wallet-credit text-wallet-credit hover:text-wallet-credit group">
          <Settings />Actions<ChevronDown className="group-data-[state=open]:rotate-180" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 p-2">
        <DropdownMenuItem className="py-3 text-wallet-credit focus:text-wallet-credit cursor-pointer" onSelect={onCredit}><CirclePlus />Credit</DropdownMenuItem>
        <DropdownMenuItem className="py-3 text-destructive focus:text-destructive cursor-pointer" onSelect={onDebit}><CircleMinus />Debit</DropdownMenuItem>
        <DropdownMenuItem className="py-3 cursor-pointer" onSelect={onPassbook}><BookOpen />Passbook</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}