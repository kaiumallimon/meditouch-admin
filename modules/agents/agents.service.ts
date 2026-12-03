import { createPanelAccount } from "@/core/auth/create-account";
import { AppError } from "@/core/http/response";
import { sendCredentialsEmail } from "@/core/mail/mailer";
import { ROLES } from "@/core/rbac/roles";
import { verifyEmailDeliverability } from "@/core/validation/email";
import { AgentsRepository } from "./agents.repository";
import {
  createAgentSchema,
  updateAgentSchema,
  type CreateAgentInput,
  type UpdateAgentInput,
} from "./agents.schema";
import type { AgentEntity } from "./agents.types";

export class AgentsService {
  constructor(private readonly repo = new AgentsRepository()) {}

  async list(search?: string): Promise<AgentEntity[]> {
    return this.repo.findAll(search?.trim());
  }

  async create(input: CreateAgentInput): Promise<{
    agent: AgentEntity;
    emailSent: boolean;
    emailNote?: string;
  }> {
    const parsed = createAgentSchema.parse(input);
    const emailCheck = await verifyEmailDeliverability(parsed.email);
    if (!emailCheck.valid) {
      throw new AppError(400, emailCheck.reason || "Invalid email", "INVALID_EMAIL");
    }

    const { userId, temporaryPassword } = await createPanelAccount({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      image: parsed.image,
      role: ROLES.USER,
    });

    const now = new Date().toISOString();
    const agent = await this.repo.create({
      userId,
      name: parsed.name,
      email: parsed.email.toLowerCase(),
      phone: parsed.phone,
      address: parsed.address,
      dob: parsed.dob,
      gender: parsed.gender,
      image: parsed.image,
      createdAt: now,
      updatedAt: now,
    });

    const mailRes = await sendCredentialsEmail({
      to: agent.email,
      name: agent.name,
      roleLabel: "Agent",
      temporaryPassword,
    }).catch((err: unknown) => ({
      sent: false,
      reason: err instanceof Error ? err.message : "Email dispatch failed",
    }));

    return {
      agent,
      emailSent: mailRes.sent,
      emailNote: mailRes.reason,
    };
  }

  async update(id: string, input: UpdateAgentInput): Promise<AgentEntity> {
    const parsed = updateAgentSchema.parse(input);
    const updated = await this.repo.update(id, parsed);
    if (!updated) {
      throw new AppError(404, "Agent not found", "NOT_FOUND");
    }
    return updated;
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new AppError(404, "Agent not found", "NOT_FOUND");
    }
  }
}
