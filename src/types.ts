export type RepositorySortBy = 'id' | 'date_added' | 'date_posted' | 'publication_queue';
export type RepositorySortOrder = 'ASC' | 'DESC';
export type RepositoryStatusFilter = 'all' | 'posted' | 'unposted';

export interface Repository {
  id: number;
  posted: boolean;
  url: string;
  text: string;
  date_added?: string;
  date_posted?: string;
  publish_priority?: number | null;
  /** GitHub topics. null until content-alchemist fetched them; [] when the repository has none. */
  topics?: string[] | null;
  /** GitHub primary language, null when there is none or it was not fetched. */
  language?: string | null;
}

export interface RepositoriesResponse {
  status: string;
  message: string;
  data: {
    all: number;
    posted: number;
    unposted: number;
    items: Repository[];
    page: number;
    page_size: number;
    total_pages: number;
    total_items: number;
  };
}

export interface GenerateResponse {
  status: string;
  added: string[];
  dont_added: string[];
}

export interface UpdatePostedResponse {
  status: string;
  message: string;
}
