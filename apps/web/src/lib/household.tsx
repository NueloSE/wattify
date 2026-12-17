"use client";

import type { HouseholdView, OnboardingStatus, SessionUser } from "@wattify/shared";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import { readCap, writeCap } from "./limits";
import { useApi } from "./use-api";
import { useMeter } from "./use-meter";
import { usePowerSession } from "./use-power";
import { useWallet, type ChannelView, type Wallet } from "./wallet";

// Set by sign-up so a new household's wallet sets itself up without another tap.
const NEW_WALLET = "wattify:new-wallet";
export const markNewWallet = () => sessionStorage.setItem(NEW_WALLET, "1");

function useChannel(wallet: Wallet | null) {
  const [view, setView] = useState<ChannelView | null>();
  const [onboarding, setOnboarding] = useState<OnboardingStatus>();
  const [error, setError] = useState<string>();

  const setup = useCallback(async () => {
    if (!wallet) return;
    setError(undefined);
    try {
      setOnboarding(await wallet.setup());
    } catch (e) {
      setError((e as Error).message);
    }
  }, [wallet]);

  useEffect(() => {
    if (!wallet) return;
    let ready = false;
    async function refresh() {
      try {
        const channel = await wallet!.channel();
        setView(channel);
        ready = channel?.state === "ChannelReady";
        // The api only matters until the channel is open; after that the balance is local.
        if (!ready) setOnboarding(await api<OnboardingStatus>("/onboarding/channel"));
        setError(undefined);
      } catch (e) {
        setError((e as Error).message);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
  }, [wallet]);

  useEffect(() => {
    if (view === null && onboarding?.state === "none" && sessionStorage.getItem(NEW_WALLET)) {
      sessionStorage.removeItem(NEW_WALLET);
      void setup();
    }
  }, [view, onboarding, setup]);

  return { view, onboarding, error, setup };
}

function useHouseholdState(user: SessionUser, signOut: () => Promise<void>) {
  const walletState = useWallet();
  const wallet = walletState.status === "ready" ? walletState.wallet : null;
  const profile = useApi<HouseholdView>("/household");
  const [cap, setCapState] = useState(() => readCap(user.id));
  // What the household picked to switch on; kept here so it survives a visit to another page.
  const [choice, setChoice] = useState<string[]>();

  /** Saves the spending limit on the api, then on this phone, which is the copy enforced. */
  const setCap = useCallback(
    async (next: bigint) => {
      await api("/household/limits", { capPerSession: next.toString() });
      writeCap(user.id, next);
      setCapState(next);
    },
    [user.id],
  );

  return {
    user,
    signOut,
    profile,
    cap,
    setCap,
    choice,
    setChoice,
    walletState,
    wallet,
    channel: useChannel(wallet),
    power: usePowerSession(wallet, cap),
    meter: useMeter(),
  };
}

type Household = ReturnType<typeof useHouseholdState>;
const HouseholdContext = createContext<Household | null>(null);

/** Lives in the household layout, so power keeps being paid for while the household moves between pages. */
export function HouseholdProvider(props: { user: SessionUser; signOut: () => Promise<void>; children: ReactNode }) {
  const household = useHouseholdState(props.user, props.signOut);
  return <HouseholdContext value={household}>{props.children}</HouseholdContext>;
}

export const useHousehold = () => use(HouseholdContext)!;
