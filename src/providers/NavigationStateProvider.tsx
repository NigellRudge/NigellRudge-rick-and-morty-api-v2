import {
  createContext,
  Dispatch,
  ReactNode,
  SetStateAction,
  useEffect,
  useState,
} from "react";
import { Character } from "@/types/rick-and-morty-api/character";
import { useRouter } from "next/router";
import { NavigationLinkItem } from "@/types/navigation-link-item";

type NavigationStateType = {
  isSideNavOpen: boolean;
  setIsSideNavOpen: Dispatch<SetStateAction<boolean>>;
  navigationLinks: NavigationLinkItem[];
  selectedCharacter: Character | null;
  setSelectedCharacter: Dispatch<SetStateAction<Character | null>>;
};

export const NavigationStateContext = createContext<NavigationStateType>({
  isSideNavOpen: false,
  setIsSideNavOpen: () => {},
  navigationLinks: [],
  selectedCharacter: null,
  setSelectedCharacter: () => {},
});

const navigationLinks: NavigationLinkItem[] = [
  { url: "/episodes", label: "Episodes" },
  { url: "/characters", label: "Characters" },
];

const NavigationStateProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [isSideNavOpen, setIsSideNavOpen] = useState(false);
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(
    null,
  );

  const handleKeyPress = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      setSelectedCharacter(null);
      setIsSideNavOpen(false);
    }
  };

  useEffect(() => {
    window.addEventListener("keydown", handleKeyPress);

    return () => {
      window.removeEventListener("keydown", handleKeyPress);
    };
  }, []);

  useEffect(() => {
    setIsSideNavOpen(false);
  }, [router.asPath]);

  return (
    <NavigationStateContext.Provider
      value={{
        setIsSideNavOpen,
        isSideNavOpen,
        navigationLinks,
        selectedCharacter,
        setSelectedCharacter,
      }}
    >
      {children}
    </NavigationStateContext.Provider>
  );
};

export default NavigationStateProvider;
