import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "../../lib/http";

interface Work {
  id: string;
  title: string;
  cover: string;
  author: string;
}

interface WorksPage {
  list: Work[];
  nextCursor: string | null;
  keyword?: string;
  searchField?: 'title' | 'author' | 'all'; // 指定搜哪个字段
}

export type WorksResponse = {
  code: number;
  data: WorksPage;
  message: string;
};

async function fetchWorks(cursor?: string, keyword?: string, searchField?: 'title' | 'author' | 'all'): Promise<WorksPage> {
  const { data } = await api.get<WorksResponse>("api/works", {
    params: {
      limit: 20,
      ...(cursor ? { cursor } : {}),
      ...(keyword ? { keyword } : {}),
      ...(searchField ? { searchField } : {}),
    },
  });
  return data.data;
}

export function useWorks(params?: {
  keyword?: string;
  searchField?: 'title' | 'author' | 'all';
}) {
  return useInfiniteQuery({
    queryKey: ["works", params],
    queryFn: ({ pageParam }) => fetchWorks(pageParam, params?.keyword, params?.searchField),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 1000 * 60,
  });
}

