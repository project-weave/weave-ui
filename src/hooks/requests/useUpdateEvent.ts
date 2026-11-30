import { useMutation, useQueryClient } from "@tanstack/react-query";

import axios from "@/utils/axios";

import { CreateEventRequest } from "./useCreateEvent";

// Editing an event sends the same details as creating one. Events are made without accounts, so anyone
// with the link can edit them (PUT /v1/event/:event_id on weave-api).
export type UpdateEventRequest = CreateEventRequest;

async function updateEvent({ eventId, request }: { eventId: string; request: UpdateEventRequest }) {
  await axios.put(`/api/v1/event/${eventId}`, request);
}

const useUpdateEvent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateEvent,
    // reload the event so the page shows the new name, dates and times
    onSuccess: (_, { eventId }) => queryClient.invalidateQueries({ queryKey: ["event", eventId] })
  });
};

export default useUpdateEvent;
