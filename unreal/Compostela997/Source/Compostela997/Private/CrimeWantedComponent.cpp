#include "CrimeWantedComponent.h"
#include "Compostela997.h"

UCrimeWantedComponent::UCrimeWantedComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
}

void UCrimeWantedComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	if (WantedLevel == EWantedLevel::None)
	{
		return;
	}

	TimeSinceLastSeenSec += DeltaTime;

	const bool bShouldEvade = TimeSinceLastSeenSec >= EvadeStartDelaySec;
	if (bShouldEvade != bIsEvading)
	{
		bIsEvading = bShouldEvade;
		OnWantedLevelChanged.Broadcast(WantedLevel, bIsEvading, FText::GetEmpty());
	}

	const float RequiredCooldown = CooldownPerStarSec + static_cast<float>(GetWantedStars()) * 6.0f;
	if (TimeSinceLastSeenSec >= RequiredCooldown)
	{
		TimeSinceLastSeenSec = EvadeStartDelaySec;
		const int32 ReducedStars = FMath::Max(0, GetWantedStars() - 1);
		SetWantedStarsInternal(ReducedStars, FText::FromString(TEXT("La guardia pierde tu rastro entre las callejuelas.")));
	}
}

void UCrimeWantedComponent::ReportCrime(int32 SeverityDelta, int32 FineSilver, const FText& Reason, FVector CrimeLocation, float PanicRadiusCm)
{
	BountySilver += FMath::Max(0, FineSilver);
	TimeSinceLastSeenSec = 0.0f;
	bIsEvading = false;

	const int32 TargetStars = FMath::Clamp(GetWantedStars() + FMath::Max(1, SeverityDelta), 1, 4);
	SetWantedStarsInternal(TargetStars, Reason);

	if (PanicRadiusCm > 100.0f)
	{
		OnCrowdPanicTriggered.Broadcast(CrimeLocation, PanicRadiusCm, static_cast<float>(TargetStars) / 4.0f);
	}
}

void UCrimeWantedComponent::NotifyGuardSpottedPlayer()
{
	if (WantedLevel == EWantedLevel::None)
	{
		return;
	}

	TimeSinceLastSeenSec = 0.0f;
	if (bIsEvading)
	{
		bIsEvading = false;
		OnWantedLevelChanged.Broadcast(WantedLevel, false, FText::GetEmpty());
	}
}

void UCrimeWantedComponent::ClearWantedAndBounty(bool bClearBounty)
{
	if (bClearBounty)
	{
		BountySilver = 0;
	}
	TimeSinceLastSeenSec = 0.0f;
	bIsEvading = false;
	SetWantedStarsInternal(0, FText::FromString(TEXT("Cuentas saldadas con Compostela.")));
}

void UCrimeWantedComponent::SetWantedStarsInternal(int32 NewStars, const FText& Reason)
{
	const EWantedLevel NextLevel = static_cast<EWantedLevel>(FMath::Clamp(NewStars, 0, 4));
	const bool bChanged = NextLevel != WantedLevel;
	WantedLevel = NextLevel;
	if (WantedLevel == EWantedLevel::None)
	{
		bIsEvading = false;
	}

	if (bChanged || !Reason.IsEmpty())
	{
		UE_LOG(LogCompostela, Log, TEXT("[Wanted] Nivel=%d Evadiendo=%d Motivo=%s"),
			static_cast<int32>(WantedLevel), bIsEvading ? 1 : 0, *Reason.ToString());
		OnWantedLevelChanged.Broadcast(WantedLevel, bIsEvading, Reason);
	}
}
