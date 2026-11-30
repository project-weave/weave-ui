import { toast } from "@/components/ui/use-toast";

// "Coming soon" for things that aren't built yet (Log in, Our story, How it works, Edit event). It drops down
// from just under the top bar, above the page's cards.
export function showComingSoon() {
  toast({ description: "Coming soon", duration: 2000, placement: "top" });
}
