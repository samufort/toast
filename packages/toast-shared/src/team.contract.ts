export type Team = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type TeamPayload = { name: string };

export type TeamUpdatePayload = Partial<TeamPayload>;
