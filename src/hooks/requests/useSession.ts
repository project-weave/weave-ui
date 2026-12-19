import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "@/components/ui/use-toast";
import axios from "@/utils/axios";

interface Account {
  email: string;
  firstName: string;
  id: string;
  lastName: string;
}

interface Session {
  googleLoginOrigin?: string;
  user: Account | null;
}

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    queryFn: async () => (await axios.get<Session>("/api/v1/auth/session")).data,
    refetchOnWindowFocus: "always",
    retry: false,
    staleTime: 60000
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => axios.post("/api/v1/auth/logout"),
    onSuccess: () => {
      client.clear();
      const path = window.location.pathname;
      window.location.replace(path === "/account" ? "/" : path);
    },
    onError: () => toast({ description: "Couldn’t log out. Try again.", variant: "failure" })
  });
}
