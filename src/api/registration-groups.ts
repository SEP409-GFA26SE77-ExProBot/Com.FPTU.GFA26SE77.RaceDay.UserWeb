import api from "@/config/axios";
import { withResolvedReg } from "@/api/events";
import type {
  CreateRegistrationGroupDto,
  GroupMemberCheckDto,
  GroupMemberLookupDto,
  RegistrationGroupDto,
} from "@/dto/registration-group.dto";

const EVENT_API = "api/v1/event";

const withMembers = (g: RegistrationGroupDto): RegistrationGroupDto => ({
  ...g,
  members: (g.members || []).map(withResolvedReg),
});

/** Kiểm tra CCCD trước khi sang người tiếp theo (trùng ĐK trên giải?). */
export async function checkGroupMember(
  eventId: string,
  idNumber: string,
  isSelf: boolean
): Promise<GroupMemberCheckDto> {
  return api.post(
    `${EVENT_API}/${encodeURIComponent(eventId)}/registration-groups/check-member`,
    { idNumber, isSelf }
  );
}

/** Tra email của người được đăng ký hộ: đã có tài khoản thì lấy thông tin từ hồ sơ của họ. */
export async function lookupGroupMember(
  eventId: string,
  email: string
): Promise<GroupMemberLookupDto> {
  return api.post(
    `${EVENT_API}/${encodeURIComponent(eventId)}/registration-groups/lookup-member`,
    { email: email.trim() }
  );
}

/** Tạo nhóm: mỗi người 1 đăng ký pending_payment, giữ chỗ chung. */
export async function createRegistrationGroup(
  eventId: string,
  data: CreateRegistrationGroupDto
): Promise<RegistrationGroupDto> {
  const g = (await api.post(
    `${EVENT_API}/${encodeURIComponent(eventId)}/registration-groups`,
    data
  )) as RegistrationGroupDto;
  return withMembers(g);
}

export async function listManagedRegistrationGroups(): Promise<RegistrationGroupDto[]> {
  const groups = await api.get(`${EVENT_API}/registration-groups/mine`) as RegistrationGroupDto[];
  return groups.map(withMembers);
}

export async function resendGroupTicket(groupId: string, registrationId: string): Promise<void> {
  await api.post(`${EVENT_API}/registration-groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(registrationId)}/resend`);
}

export async function getRegistrationGroup(
  groupId: string
): Promise<RegistrationGroupDto> {
  const g = (await api.get(
    `${EVENT_API}/registration-groups/${encodeURIComponent(groupId)}`
  )) as RegistrationGroupDto;
  return withMembers(g);
}

/** Hủy nhóm chưa thanh toán (nhả chỗ cho mọi người trong nhóm). */
export async function cancelRegistrationGroup(
  groupId: string
): Promise<RegistrationGroupDto> {
  return api.post(
    `${EVENT_API}/registration-groups/${encodeURIComponent(groupId)}/cancel`
  );
}
