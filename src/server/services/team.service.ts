import "server-only";
import { InvitationStatus, RoleKey } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sendEmail } from "@/lib/email";
import { getServerEnv } from "@/lib/env";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission, ForbiddenError } from "@/lib/permissions/guard";
import { generateInviteToken, hashInviteToken } from "@/lib/security/tokens";
import type {
  InviteMemberInput,
  UpdateMemberRoleInput,
} from "@/lib/validation/team";
import type { RoleKey as AppRoleKey, TenantContext } from "@/types";

export class TeamBusinessError extends Error {
  code: "CONFLICT" | "NOT_FOUND" | "PLAN_LIMIT_REACHED" | "FORBIDDEN";

  constructor(
    code: "CONFLICT" | "NOT_FOUND" | "PLAN_LIMIT_REACHED" | "FORBIDDEN",
    message: string
  ) {
    super(message);
    this.name = "TeamBusinessError";
    this.code = code;
  }
}

export async function getTeamOverview(ctx: TenantContext) {
  assertPermission(ctx, PERMISSIONS.TEAM_READ);

  const [memberships, invitations, subscription] = await Promise.all([
    prisma.membership.findMany({
      where: { organizationId: ctx.organizationId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        role: { select: { id: true, key: true, name: true } },
      },
      orderBy: { joinedAt: "asc" },
    }),
    prisma.invitation.findMany({
      where: {
        organizationId: ctx.organizationId,
        status: InvitationStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
      include: {
        role: { select: { key: true, name: true } },
        invitedBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.subscription.findUnique({
      where: { organizationId: ctx.organizationId },
      select: { plan: true, seatLimit: true },
    }),
  ]);

  const seatLimit = subscription?.seatLimit ?? 5;
  const activeSeats = memberships.filter((m) => m.status === "ACTIVE").length;

  return {
    plan: subscription?.plan ?? "FREE",
    seatLimit,
    seatsUsed: activeSeats + invitations.length,
    members: memberships.map((m) => ({
      id: m.id,
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      roleKey: m.role.key as AppRoleKey,
      roleName: m.role.name,
      status: m.status,
      joinedAt: m.joinedAt,
    })),
    invitations: invitations.map((inv) => ({
      id: inv.id,
      email: inv.email,
      roleKey: inv.role.key as AppRoleKey,
      roleName: inv.role.name,
      invitedByName: inv.invitedBy?.name ?? "Admin",
      expiresAt: inv.expiresAt,
      createdAt: inv.createdAt,
    })),
  };
}

export async function createInvitation(
  ctx: TenantContext,
  input: InviteMemberInput
) {
  assertPermission(ctx, PERMISSIONS.TEAM_INVITE);

  const orgId = ctx.organizationId;

  const [organization, subscription, activeCount, pendingCount, existingUser] =
    await Promise.all([
      prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true, slug: true },
      }),
      prisma.subscription.findUnique({
        where: { organizationId: orgId },
        select: { seatLimit: true, plan: true },
      }),
      prisma.membership.count({
        where: { organizationId: orgId, status: "ACTIVE" },
      }),
      prisma.invitation.count({
        where: {
          organizationId: orgId,
          status: InvitationStatus.PENDING,
          expiresAt: { gt: new Date() },
        },
      }),
      prisma.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      }),
    ]);

  const seatLimit = subscription?.seatLimit ?? 5;
  if (activeCount + pendingCount >= seatLimit) {
    throw new TeamBusinessError(
      "PLAN_LIMIT_REACHED",
      `Seat limit reached (${seatLimit} seats on ${subscription?.plan ?? "FREE"} plan). Upgrade your plan to invite more teammates.`
    );
  }

  if (existingUser) {
    const existingMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: existingUser.id,
          organizationId: orgId,
        },
      },
      select: { id: true },
    });
    if (existingMembership) {
      throw new TeamBusinessError(
        "CONFLICT",
        "This user is already a member of the organization."
      );
    }
  }

  const existingInvite = await prisma.invitation.findFirst({
    where: {
      organizationId: orgId,
      email: input.email,
      status: InvitationStatus.PENDING,
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });

  if (existingInvite) {
    throw new TeamBusinessError(
      "CONFLICT",
      "A pending invitation already exists for this email."
    );
  }

  const role = await prisma.role.findUnique({
    where: {
      organizationId_key: {
        organizationId: orgId,
        key: input.roleKey as RoleKey,
      },
    },
    select: { id: true, name: true },
  });

  if (!role) {
    throw new TeamBusinessError("NOT_FOUND", "Selected role was not found.");
  }

  const { rawToken, tokenHash } = generateInviteToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await prisma.$transaction(async (tx) => {
    const created = await tx.invitation.create({
      data: {
        organizationId: orgId,
        email: input.email,
        roleId: role.id,
        tokenHash,
        invitedById: ctx.userId,
        expiresAt,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: orgId,
        actorId: ctx.userId,
        action: "INVITATION_CREATED",
        resourceType: "Invitation",
        resourceId: created.id,
        metadata: { email: input.email, roleKey: input.roleKey },
      },
    });

    return created;
  });

  const env = getServerEnv();
  const inviteUrl = new URL(`/invite/${rawToken}`, env.NEXT_PUBLIC_APP_URL).href;

  const emailResult = await sendEmail({
    to: input.email,
    subject: `You're invited to join ${organization?.name ?? "ClientFlow"} on ClientFlow`,
    text: `You have been invited to join ${organization?.name ?? "a workspace"} as ${role.name}. Accept your invitation here: ${inviteUrl}`,
    html: `<p>You have been invited to join <strong>${organization?.name ?? "ClientFlow"}</strong> as <strong>${role.name}</strong>.</p><p><a href="${inviteUrl}">Accept Invitation</a></p>`,
  });

  return {
    invitationId: invitation.id,
    inviteUrl,
    emailDelivered: emailResult.delivered,
  };
}

export async function revokeInvitation(
  ctx: TenantContext,
  invitationId: string
) {
  assertPermission(ctx, PERMISSIONS.TEAM_INVITE);

  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, organizationId: ctx.organizationId },
    select: { id: true, email: true, status: true },
  });

  if (!invitation) {
    throw new TeamBusinessError("NOT_FOUND", "Invitation not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.invitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.REVOKED },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "INVITATION_REVOKED",
        resourceType: "Invitation",
        resourceId: invitation.id,
        metadata: { email: invitation.email },
      },
    });
  });
}

export async function updateMemberRole(
  ctx: TenantContext,
  input: UpdateMemberRoleInput
) {
  assertPermission(ctx, PERMISSIONS.TEAM_MANAGE);

  const target = await prisma.membership.findFirst({
    where: { id: input.membershipId, organizationId: ctx.organizationId },
    include: { role: { select: { key: true } } },
  });

  if (!target) {
    throw new TeamBusinessError("NOT_FOUND", "Team member not found.");
  }

  // Only an OWNER may modify another OWNER or promote someone to OWNER
  if (
    ctx.role !== "OWNER" &&
    (target.role.key === "OWNER" || input.roleKey === "OWNER")
  ) {
    throw new ForbiddenError("Only an Organization Owner can manage Owner roles.");
  }

  // Protect against demoting the last remaining OWNER
  if (target.role.key === "OWNER" && input.roleKey !== "OWNER") {
    const ownerCount = await prisma.membership.count({
      where: {
        organizationId: ctx.organizationId,
        status: "ACTIVE",
        role: { key: "OWNER" },
      },
    });
    if (ownerCount <= 1) {
      throw new TeamBusinessError(
        "FORBIDDEN",
        "An organization must always have at least one Owner."
      );
    }
  }

  const nextRole = await prisma.role.findUnique({
    where: {
      organizationId_key: {
        organizationId: ctx.organizationId,
        key: input.roleKey as RoleKey,
      },
    },
    select: { id: true },
  });

  if (!nextRole) {
    throw new TeamBusinessError("NOT_FOUND", "Target role not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.membership.update({
      where: { id: target.id },
      data: { roleId: nextRole.id },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "MEMBER_ROLE_UPDATED",
        resourceType: "Membership",
        resourceId: target.id,
        metadata: {
          previousRole: target.role.key,
          newRole: input.roleKey,
        },
      },
    });
  });
}

export async function removeMember(ctx: TenantContext, membershipId: string) {
  assertPermission(ctx, PERMISSIONS.TEAM_MANAGE);

  const target = await prisma.membership.findFirst({
    where: { id: membershipId, organizationId: ctx.organizationId },
    include: {
      role: { select: { key: true } },
      user: { select: { email: true } },
    },
  });

  if (!target) {
    throw new TeamBusinessError("NOT_FOUND", "Team member not found.");
  }

  if (target.role.key === "OWNER" && ctx.role !== "OWNER") {
    throw new ForbiddenError("Only an Organization Owner can remove an Owner.");
  }

  if (target.role.key === "OWNER") {
    const ownerCount = await prisma.membership.count({
      where: {
        organizationId: ctx.organizationId,
        status: "ACTIVE",
        role: { key: "OWNER" },
      },
    });
    if (ownerCount <= 1) {
      throw new TeamBusinessError(
        "FORBIDDEN",
        "Cannot remove the last remaining Owner of this organization."
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.membership.delete({ where: { id: target.id } });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "MEMBER_REMOVED",
        resourceType: "Membership",
        resourceId: target.id,
        metadata: { removedEmail: target.user.email, role: target.role.key },
      },
    });
  });
}

export async function getInvitationPreview(rawToken: string) {
  const tokenHash = hashInviteToken(rawToken);

  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash },
    include: {
      organization: { select: { name: true, slug: true, deletedAt: true } },
      role: { select: { name: true, key: true } },
      invitedBy: { select: { name: true } },
    },
  });

  if (!invitation || invitation.organization.deletedAt) {
    return { status: "NOT_FOUND" as const };
  }

  if (invitation.status !== InvitationStatus.PENDING) {
    return { status: invitation.status };
  }

  if (invitation.expiresAt < new Date()) {
    return { status: "EXPIRED" as const };
  }

  return {
    status: "VALID" as const,
    email: invitation.email,
    organizationName: invitation.organization.name,
    organizationSlug: invitation.organization.slug,
    roleName: invitation.role.name,
    invitedByName: invitation.invitedBy?.name ?? "An administrator",
    expiresAt: invitation.expiresAt,
  };
}

export async function acceptInvitation(
  rawToken: string,
  user: { id: string; email: string }
) {
  const tokenHash = hashInviteToken(rawToken);

  return prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({
      where: { tokenHash },
      include: {
        organization: { select: { id: true, slug: true, deletedAt: true } },
      },
    });

    if (
      !invitation ||
      invitation.organization.deletedAt ||
      invitation.status !== InvitationStatus.PENDING
    ) {
      throw new TeamBusinessError(
        "NOT_FOUND",
        "This invitation is no longer valid."
      );
    }

    if (invitation.expiresAt < new Date()) {
      await tx.invitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      throw new TeamBusinessError(
        "CONFLICT",
        "This invitation has expired. Ask your admin to send a new one."
      );
    }

    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new TeamBusinessError(
        "FORBIDDEN",
        `This invitation was sent to ${invitation.email}. Please sign in with that email address.`
      );
    }

    await tx.membership.upsert({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: invitation.organizationId,
        },
      },
      update: {
        roleId: invitation.roleId,
        status: "ACTIVE",
      },
      create: {
        userId: user.id,
        organizationId: invitation.organizationId,
        roleId: invitation.roleId,
      },
    });

    await tx.invitation.update({
      where: { id: invitation.id },
      data: {
        status: InvitationStatus.ACCEPTED,
        acceptedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: invitation.organizationId,
        actorId: user.id,
        action: "INVITATION_ACCEPTED",
        resourceType: "Invitation",
        resourceId: invitation.id,
        metadata: { email: user.email },
      },
    });

    return { organizationSlug: invitation.organization.slug };
  });
}
