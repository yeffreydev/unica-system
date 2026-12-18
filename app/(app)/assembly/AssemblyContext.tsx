"use client";

import CelebrationOverlay from "./live/CelebrationOverlay";
import { assemblySteps, IAssemblyStep } from "@/app/(app)/assembly/steps";
import { IAssemblySchedule } from "@/app/(app)/assembly/types";
import { createContext, useContext, useState, ReactNode, useEffect, useCallback, useRef } from "react";
import { apiGetAssemblySchedule, apiStartAssemblySchedule, apiFinishAssembly } from "./api";
import { useRouter } from "next/navigation";
import { AuthContext } from "@/context/auth/AuthContex";

interface AssemblyState {
  isActive: boolean;
  currentStep: number;
  totalTime: number;
  stepStartTime: number | null;

  assemblySteps: IAssemblyStep[];
}

interface CashBalance {
  currentBalance: number;
  totalExpenses: number;
  availableBalance: number;
  lastUpdated: Date;
}

interface AssemblyContextType {
  assemblyState: AssemblyState;
  assembly: IAssemblySchedule | null;
  isAssemblyNotFound: boolean;
  cashBalance: CashBalance;
  updateCashBalance: (balance: CashBalance) => void;
  startAssembly: () => void;
  endAssembly: (scheduleRunId: string) => Promise<void>;
  setCurrentStep: (step: number) => void;
  updateTotalTime: (time: number) => void;
  getStepStatus: (stepId: number) => 'pending' | 'active' | 'completed';
  progressPercentage: number;
  refetchAssembly: () => Promise<IAssemblySchedule | null>;
}

const AssemblyContext = createContext<AssemblyContextType | undefined>(undefined);

const initialAssemblySteps: IAssemblyStep[] = Array.from(assemblySteps);

const initialState: AssemblyState = {
  isActive: false,
  currentStep: 1,
  totalTime: 0,
  stepStartTime: null,
  assemblySteps: initialAssemblySteps
};

export function AssemblyProvider({ children }: { children: ReactNode }) {
  const [assemblyState, setAssemblyState] = useState<AssemblyState>(() => {
    // Load from localStorage
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('assembly-current-step');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...initialState, currentStep: parsed.currentStep || 1 };
      }
    }
    return initialState;
  });
  const [assembly, setAssembly] = useState<IAssemblySchedule | null>(null);
  const [isAssemblyNotFound, setIsAssemblyNotFound] = useState<boolean>(false);
  const [cashBalance, setCashBalance] = useState<CashBalance>({
    currentBalance: 0,
    totalExpenses: 0,
    availableBalance: 0,
    lastUpdated: new Date()
  });
  // Vive acá y no en el paso final: al terminar se sale de esa pantalla.
  const [celebrating, setCelebrating] = useState(false);
  const { auth } = useContext(AuthContext);
  const router = useRouter();
  const prevBalanceRef = useRef<CashBalance | null>(null);

  const updateCashBalance = useCallback((balance: CashBalance) => {
    // Only update if values actually changed
    if (
      !prevBalanceRef.current ||
      prevBalanceRef.current.currentBalance !== balance.currentBalance ||
      prevBalanceRef.current.totalExpenses !== balance.totalExpenses ||
      prevBalanceRef.current.availableBalance !== balance.availableBalance
    ) {
      prevBalanceRef.current = balance;
      setCashBalance(balance);
    }
  }, []);

  const refetchAssembly = useCallback(async () => {
    try {
      const data = await apiGetAssemblySchedule();
      setAssembly(data);
      setIsAssemblyNotFound(false);
      return data;
    } catch (error: any) {
      if (error?.response?.status === 404) {
        setIsAssemblyNotFound(true);
        setAssembly(null);
      } else {
        console.error('Error fetching assembly:', error);
      }
      return null;
    }
  }, []);

  const startAssembly = async() => {
    try {
      const res = await apiStartAssemblySchedule();
      if (res.status >= 200 && res.status < 300) {
        setAssemblyState({ ...initialState, currentStep: 1, stepStartTime: Date.now() });
        if (typeof window !== 'undefined') {
          localStorage.setItem('assembly-current-step', JSON.stringify({ currentStep: 1 }));
        }
        await refetchAssembly();
        router.push("/assembly/live");
      }
    } catch (error) {
      console.error('Error starting assembly:', error);
    }
  };

  const endAssembly = async (scheduleRunId: string) => {
    try {
      await apiFinishAssembly(scheduleRunId);
      setCelebrating(true);
      setAssemblyState(initialState);
      // Clear localStorage
      if (typeof window !== 'undefined') {
        localStorage.removeItem('assembly-current-step');
      }
      // Recargar el schedule para que la próxima asamblea aparezca
      await refetchAssembly();
      router.push('/assembly');
    } catch (error) {
      console.error('Error finishing assembly:', error);
      throw error;
    }
  };

  const setCurrentStep = (step: number) => {
    setAssemblyState(prev => {
      const newState = {
        ...prev,
        currentStep: step,
        stepStartTime: Date.now(),
        assemblySteps: prev.assemblySteps.map(stepItem => ({
          ...stepItem,
          status: (stepItem.id < step ? 'completed' :
                  stepItem.id === step ? 'active' : 'pending') as 'completed' | 'active' | 'pending'
        }))
      };
      // Save to localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('assembly-current-step', JSON.stringify({ currentStep: step }));
      }
      return newState;
    });
  };

  const updateTotalTime = (time: number) => {
    setAssemblyState(prev => ({
      ...prev,
      totalTime: time
    }));
  };



  const getStepStatus = (stepId: number): 'pending' | 'active' | 'completed' => {
    if (stepId < assemblyState.currentStep) return 'completed';
    if (stepId === assemblyState.currentStep) return 'active';
    return 'pending';
  };

  const progressPercentage = (assemblyState.currentStep / assemblyState.assemblySteps.length) * 100;

  const value: AssemblyContextType = {
    assembly, // Aquí podrías cargar datos reales desde un backend si es necesario
    assemblyState,
    isAssemblyNotFound,
    cashBalance,
    updateCashBalance,
    startAssembly,
    endAssembly,
    setCurrentStep,
    updateTotalTime,
    getStepStatus,
    progressPercentage,
    refetchAssembly,
  };

  useEffect(() => {
    if (!auth.authenticated) return;
    refetchAssembly();
  }, [auth.authenticated, refetchAssembly]);

  return (
    <AssemblyContext.Provider value={value}>
      {children}
      <CelebrationOverlay open={celebrating} onClose={() => setCelebrating(false)} />
    </AssemblyContext.Provider>
  );
}

export function useAssembly() {
  const context = useContext(AssemblyContext);
  if (context === undefined) {
    throw new Error("useAssembly must be used within an AssemblyProvider");
  }
  return context;
} 