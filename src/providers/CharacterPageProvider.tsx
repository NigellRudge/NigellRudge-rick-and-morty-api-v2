import {
  createContext,
  ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { Character } from "@/types/rick-and-morty-api/character";
import useSWR from "swr";
import { rickAndMortyClient } from "@/http/rick-and-morty-api";
import { FilterType } from "@/types/filters";
import { Location } from "@/types/rick-and-morty-api/location";
import { useRouter } from "next/router";
import debounce from "lodash/debounce";
import { hasItems } from "@/utils/list";

const DEFAULT_PAGE_SIZE = 20;

const getIdsForPage = (ids: number[] = [], page: number = 1) => {
  if (!ids || !hasItems(ids)) return [];
  const offset = (page - 1) * DEFAULT_PAGE_SIZE;
  const cutOff = offset + DEFAULT_PAGE_SIZE;
  return ids.slice(offset, cutOff);
};

type ContextType = {
  isLoading: boolean;
  results: Character[];
  setSelectedLocation: (data?: Location[]) => void;
  defaultLocations: Location[];
  clearFilters: () => void;
  filters: FilterType;
  loadMore?: (page?: number) => void;
  fetchLocations?: (input: string) => Promise<Location[]>;
  updateActiveFiltersForKey: <K extends keyof FilterType>(
    key: K,
    value: FilterType[K],
  ) => void;
  totalResults: number;
  canLoadMore: boolean;
};

export const CharacterPageContext = createContext<ContextType>({
  isLoading: false,
  results: [],
  filters: {},
  loadMore: () => {},
  clearFilters: () => {},
  setSelectedLocation: () => {},
  fetchLocations: async () => [],
  updateActiveFiltersForKey: () => {},
  totalResults: 0,
  canLoadMore: true,
  defaultLocations: [],
});

const CharacterPageProvider = ({ children }: { children: ReactNode }) => {
  const { query } = useRouter();
  const [results, setResults] = useState<Character[]>([]);
  const [filters, setFilters] = useState<FilterType>({});
  const [page, setPage] = useState<number>(1);
  const [totalResults, setTotalResults] = useState<number>(0);
  const [canLoadMore, setCanLoadMore] = useState<boolean>(true);
  const [defaultLocations, setDefaultLocations] = useState<Location[]>([]);

  const name = (query?.name || "") as string;

  const { selectedFilters, cacheKey } = useMemo(() => {
    const selectedIds = getIdsForPage(filters.selectedIds, page);
    const mergedFilters = { ...filters, selectedIds, name, page };
    const cacheKey = canLoadMore
      ? ["characters", JSON.stringify(mergedFilters)].join("-")
      : null;
    return { selectedFilters: mergedFilters, cacheKey };
  }, [canLoadMore, filters, name, page]);

  const { isValidating: isLoading, mutate } = useSWR(cacheKey, {
    fetcher: async () => {
      try {
        if (
          selectedFilters.selectedIds &&
          selectedFilters?.selectedIds?.length > 0
        ) {
          if (selectedFilters?.selectedIds.length === 0) {
            setCanLoadMore(false);
            return;
          }
          const response = await rickAndMortyClient.getCharactersById(
            selectedFilters?.selectedIds,
            { ...selectedFilters, page: null, selectedIds: [] },
          );
          if (response) {
            const newValue = Array.isArray(response) ? response : [response];
            setResults((prev: Character[]) => {
              if (page === 1) {
                return newValue;
              }
              return [...prev, ...newValue];
            });
            setTotalResults(filters.selectedIds?.length || 0);
          }
          return;
        }
        const response =
          await rickAndMortyClient.getCharacters(selectedFilters);

        if (response) {
          setCanLoadMore(
            Boolean(response.info.next) && response.info.pages > 1,
          );
          setResults((prev) => {
            if (page === 1) return response.results;
            return [...prev, ...response.results];
          });
          setTotalResults(response.info.count);
        }
      } catch (error) {
        console.log(error);
      }
    },
  });

  useSWR("character-page-default-location", {
    fetcher: async () => {
      try {
        const response = await rickAndMortyClient.getDefaultLocations();
        if (response) {
          setDefaultLocations(response.slice(0, 5));
        }
      } catch (error) {
        console.log(error);
      }
    },
  });

  const loadMore = (jumpToPage?: number) => {
    if (jumpToPage !== undefined) {
      setPage(jumpToPage!);
      return;
    }
    setPage((prev) => prev + 1);
  };

  const debouncedFetch = debounce(
    async (input: string, resolve: (value: Location[]) => void) => {
      try {
        const response = await rickAndMortyClient.getLocations(input);
        resolve(response?.results || []);
      } catch (error) {
        console.log(error);
      }
    },
    250,
  );

  const fetchLocations = (input: string): Promise<Location[]> => {
    return new Promise((resolve) => {
      debouncedFetch(input, resolve);
    });
  };

  const updateActiveFiltersForKey = useCallback(
    <K extends keyof FilterType>(key: K, value: FilterType[K]) => {
      if (value === undefined) return;
      const shouldMutate = Array.isArray(value) && value.length === 0;
      setPage(1);
      setFilters((prev) => {
        return {
          ...prev,
          [key]: value,
        };
      });
      setCanLoadMore(true);
      if (shouldMutate) mutate();
    },
    [setFilters],
  );

  const setSelectedLocation = useCallback(
    async (locations?: Location[]) => {
      if (!locations) return;
      const characterIds = locations
        .reduce((acc: string[], current: Location) => {
          if (!current) return acc;
          const characterIds = current.residents.map((resident) =>
            resident.replace(
              `${process.env.NEXT_PUBLIC_RICK_AND_MORTY_API_URL}/character/`,
              "",
            ),
          );
          if (characterIds.length === 0) return acc;
          return [...acc, ...characterIds];
        }, [])
        .map((id) => parseInt(id));
      if (!characterIds) return;
      updateActiveFiltersForKey("selectedIds", characterIds);
    },
    [updateActiveFiltersForKey],
  );

  const clearFilters = () => {
    setFilters({});
    mutate();
  };

  return (
    <CharacterPageContext.Provider
      value={{
        isLoading: isLoading,
        results,
        filters,
        loadMore,
        fetchLocations,
        updateActiveFiltersForKey,
        setSelectedLocation,
        clearFilters,
        totalResults,
        canLoadMore,
        defaultLocations,
      }}
    >
      {children}
    </CharacterPageContext.Provider>
  );
};

export default CharacterPageProvider;
