'use client';

import React, { Component, ErrorInfo, ReactNode, useState } from 'react';
import { PricingTable, useUser } from '@clerk/nextjs';
import { useSubscription } from '@/hooks/useSubscription';
import { PLANS, PLAN_LIMITS, PlanType } from '@/lib/subscription-constants';
import { Check, Sparkles, ExternalLink, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: (error: Error, reset: () => void) => ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class PricingErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('Clerk PricingTable billing notice caught:', error.message, errorInfo);
  }

  reset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      return this.props.fallback(this.state.error, this.reset);
    }
    return this.props.children;
  }
}

interface PlanCardProps {
  id: PlanType;
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  isPopular?: boolean;
  isCurrentPlan: boolean;
}

function PlanCard({
  name,
  price,
  period,
  description,
  features,
  isPopular,
  isCurrentPlan,
}: PlanCardProps) {
  return (
    <div
      className={`relative flex flex-col p-6 rounded-2xl bg-white border transition-all shadow-sm ${
        isPopular
          ? 'border-[#212a3b] shadow-md ring-2 ring-[#212a3b]/10'
          : 'border-gray-200 hover:border-gray-300'
      }`}
    >
      {isPopular && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#212a3b] text-white text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1 shadow-sm">
          <Sparkles className="size-3" /> Most Popular
        </span>
      )}

      <div className="mb-4">
        <h3 className="text-xl font-bold font-serif text-[#212a3b]">{name}</h3>
        <p className="text-sm text-gray-500 mt-1 min-h-[40px]">{description}</p>
      </div>

      <div className="mb-6 flex items-baseline gap-1">
        <span className="text-4xl font-extrabold text-[#212a3b]">{price}</span>
        <span className="text-sm text-gray-500 font-medium">{period}</span>
      </div>

      <ul className="space-y-3 mb-8 flex-1">
        {features.map((feature, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-sm text-[#3d485e]">
            <Check className="size-4 text-emerald-600 mt-0.5 shrink-0" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto">
        {isCurrentPlan ? (
          <div className="w-full py-2.5 px-4 text-center text-sm font-semibold text-[#212a3b] bg-[#f3e4c7] rounded-xl">
            Current Plan
          </div>
        ) : (
          <Button
            asChild
            className={`w-full h-11 rounded-xl font-medium text-sm transition-all ${
              isPopular
                ? 'bg-[#212a3b] text-white hover:bg-[#3d485e]'
                : 'bg-gray-100 text-[#212a3b] hover:bg-gray-200'
            }`}
          >
            <Link href="https://dashboard.clerk.com/last-active?path=billing/settings" target="_blank">
              Upgrade to {name}
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}

export function CustomPricingGrid() {
  const { plan: currentPlan } = useSubscription();

  const plansData: PlanCardProps[] = [
    {
      id: PLANS.FREE,
      name: 'Free',
      price: '$0',
      period: 'forever',
      description: 'Ideal for trying out interactive book voice chats.',
      isCurrentPlan: currentPlan === PLANS.FREE,
      features: [
        `${PLAN_LIMITS[PLANS.FREE].maxBooks} Book upload`,
        `${PLAN_LIMITS[PLANS.FREE].maxSessionsPerMonth} Voice sessions per month`,
        `${PLAN_LIMITS[PLANS.FREE].maxDurationPerSession} Minutes max per session`,
        'Real time voice responses',
        'Standard ElevenLabs personas',
      ],
    },
    {
      id: PLANS.STANDARD,
      name: 'Standard',
      price: '$9',
      period: '/ month',
      description: 'For enthusiastic readers wanting longer book discussions.',
      isCurrentPlan: currentPlan === PLANS.STANDARD,
      features: [
        `Up to ${PLAN_LIMITS[PLANS.STANDARD].maxBooks} Books in library`,
        `${PLAN_LIMITS[PLANS.STANDARD].maxSessionsPerMonth} Voice sessions per month`,
        `${PLAN_LIMITS[PLANS.STANDARD].maxDurationPerSession} Minutes max per session`,
        'Full conversation session history',
        'All voice persona selections',
      ],
    },
    {
      id: PLANS.PRO,
      name: 'Pro',
      price: '$19',
      period: '/ month',
      description: 'For power researchers and lifelong learners without limits.',
      isPopular: true,
      isCurrentPlan: currentPlan === PLANS.PRO,
      features: [
        `Up to ${PLAN_LIMITS[PLANS.PRO].maxBooks} Books in library`,
        'Unlimited voice sessions every month',
        `${PLAN_LIMITS[PLANS.PRO].maxDurationPerSession} Minutes max per session`,
        'Complete transcript export and history',
        'Priority AI response generation',
        'Access to newest experimental voices',
      ],
    },
  ];

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
        {plansData.map((plan) => (
          <PlanCard key={plan.id} {...plan} />
        ))}
      </div>
    </div>
  );
}

export default function PricingSection() {
  const [useCustomGrid, setUseCustomGrid] = useState(false);

  if (useCustomGrid) {
    return (
      <div className="w-full space-y-6">
        <CustomPricingGrid />
      </div>
    );
  }

  return (
    <div className="w-full">
      <PricingErrorBoundary
        fallback={(error) => (
          <div className="w-full space-y-6">
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5">
                <ShieldAlert className="size-5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-semibold">Clerk Billing is currently disabled</span>
                  <p className="text-xs text-amber-800 mt-0.5">
                    To use live Clerk Stripe payments, enable Billing in your Clerk Dashboard. Showing plan limits below.
                  </p>
                </div>
              </div>
              <a
                href="https://dashboard.clerk.com/last-active?path=billing/settings"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-medium rounded-lg text-xs transition-colors shrink-0"
              >
                Enable in Clerk Dashboard <ExternalLink className="size-3.5" />
              </a>
            </div>

            <CustomPricingGrid />
          </div>
        )}
      >
        <div className="clerk-pricing-container">
          <PricingTable />
        </div>
      </PricingErrorBoundary>
    </div>
  );
}
