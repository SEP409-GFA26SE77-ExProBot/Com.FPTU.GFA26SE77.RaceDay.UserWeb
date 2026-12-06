export interface RunnerPageDto<T> {
  items: T[];
  totalCount: number;
  totalPages: number;
  page: number;
  pageSize: number;
}

export interface RecentJoinedEventDto {
  id: string;
  name: string;
  date: string;
  endDate: string | null;
  location: string;
}
