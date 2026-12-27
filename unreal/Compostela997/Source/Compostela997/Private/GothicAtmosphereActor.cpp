#include "GothicAtmosphereActor.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PostProcessComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"

AGothicAtmosphereActor::AGothicAtmosphereActor()
{
	PrimaryActorTick.bCanEverTick = true;

	USceneComponent* Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;

	SunMoonLight = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("SunMoonLight"));
	SunMoonLight->SetupAttachment(RootComponent);
	SunMoonLight->SetMobility(EComponentMobility::Movable);
	SunMoonLight->bUseTemperature = true;
	SunMoonLight->Temperature = 5400.0f;
	SunMoonLight->Intensity = 6.5f;
	SunMoonLight->VolumetricScatteringIntensity = 2.2f;
	SunMoonLight->bAtmosphereSunLight = true;

	SkyLight = CreateDefaultSubobject<USkyLightComponent>(TEXT("SkyLight"));
	SkyLight->SetupAttachment(RootComponent);
	SkyLight->SetMobility(EComponentMobility::Movable);
	SkyLight->bRealTimeCapture = true;
	SkyLight->Intensity = 0.85f;
	SkyLight->VolumetricScatteringIntensity = 1.2f;

	SkyAtmosphere = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("SkyAtmosphere"));
	SkyAtmosphere->SetupAttachment(RootComponent);

	HeightFog = CreateDefaultSubobject<UExponentialHeightFogComponent>(TEXT("HeightFog"));
	HeightFog->SetupAttachment(RootComponent);
	HeightFog->SetFogDensity(0.022f);
	HeightFog->SetFogHeightFalloff(0.28f);
	HeightFog->SetVolumetricFog(true);
	HeightFog->SetVolumetricFogScatteringDistribution(0.35f);
	HeightFog->SetVolumetricFogExtinctionScale(1.35f);
	HeightFog->SetVolumetricFogDistance(8500.0f);

	// Gradación gótica oscura (estilo The Witcher 3: sombras pizarra/musgo, luces ámbar, contraste fílmico)
	GothicPostProcess = CreateDefaultSubobject<UPostProcessComponent>(TEXT("GothicPostProcess"));
	GothicPostProcess->SetupAttachment(RootComponent);
	GothicPostProcess->bUnbound = true;

	FPostProcessSettings& PP = GothicPostProcess->Settings;
	PP.bOverride_ColorSaturation = true;
	PP.ColorSaturation = FVector4(0.88f, 0.87f, 0.85f, 1.0f);
	PP.bOverride_ColorContrast = true;
	PP.ColorContrast = FVector4(1.09f, 1.08f, 1.07f, 1.0f);
	PP.bOverride_ColorGainShadows = true;
	PP.ColorGainShadows = FVector4(0.92f, 0.96f, 1.04f, 1.0f);
	PP.bOverride_ColorGainHighlights = true;
	PP.ColorGainHighlights = FVector4(1.06f, 0.99f, 0.91f, 1.0f);
	PP.bOverride_VignetteIntensity = true;
	PP.VignetteIntensity = 0.52f;
	PP.bOverride_BloomIntensity = true;
	PP.BloomIntensity = 0.42f;
}

void AGothicAtmosphereActor::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	ApplyAtmosphere();
}

void AGothicAtmosphereActor::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (GameMinutesPerRealSecond > 0.0f)
	{
		TimeOfDayHours = FMath::Fmod(TimeOfDayHours + (GameMinutesPerRealSecond / 60.0f) * DeltaTime, 24.0f);
	}

	if (LightningFlashStrength > 0.001f)
	{
		LightningFlashStrength = FMath::FInterpTo(LightningFlashStrength, 0.0f, DeltaTime, 7.5f);
	}

	if (StormIntensity > 0.55f)
	{
		NextStormLightningTimer -= DeltaTime;
		if (NextStormLightningTimer <= 0.0f)
		{
			TriggerLightningFlash();
			NextStormLightningTimer = FMath::FRandRange(10.0f, 24.0f);
		}
	}

	ApplyAtmosphere();
}

void AGothicAtmosphereActor::TriggerLightningFlash()
{
	LightningFlashStrength = 1.0f;
}

void AGothicAtmosphereActor::ApplyAtmosphere()
{
	if (!SunMoonLight || !HeightFog || !SkyLight)
	{
		return;
	}

	// Arco solar (6:00 amanecer -> 13:00 cenit -> 20:00 ocaso)
	const float SunAngleRad = ((TimeOfDayHours - 6.0f) / 14.0f) * PI;
	const float SunElev = FMath::Sin(SunAngleRad);
	const bool bIsDay = SunElev > 0.02f;

	const float PitchDeg = bIsDay
		? FMath::Clamp(-FMath::RadiansToDegrees(FMath::Asin(FMath::Clamp(SunElev, 0.05f, 1.0f))), -68.0f, -8.0f)
		: -32.0f;
	const float YawDeg = FMath::Lerp(-135.0f, 45.0f, FMath::Clamp((TimeOfDayHours - 6.0f) / 14.0f, 0.0f, 1.0f));
	SunMoonLight->SetWorldRotation(FRotator(PitchDeg, YawDeg, 0.0f));

	const float StormDamp = 1.0f - StormIntensity * 0.55f;
	if (bIsDay)
	{
		const float WarmDawnDusk = 1.0f - FMath::Clamp(SunElev * 2.2f, 0.0f, 1.0f);
		SunMoonLight->SetTemperature(FMath::Lerp(5600.0f, 3400.0f, WarmDawnDusk));
		SunMoonLight->SetIntensity(FMath::Lerp(2.4f, 8.2f, SunElev) * StormDamp + LightningFlashStrength * 14.0f);
	}
	else
	{
		// Luz lunar fría azul-pizarra + posible relámpago
		SunMoonLight->SetTemperature(9200.0f);
		SunMoonLight->SetIntensity(0.45f * StormDamp + LightningFlashStrength * 16.0f);
	}

	// Niebla volumétrica atlántica más espesa en alba, noche o tormenta
	const float NightFactor = bIsDay ? 0.0f : 1.0f;
	const float FogDensity = FMath::Lerp(0.018f, 0.042f, FMath::Clamp(StormIntensity * 0.7f + NightFactor * 0.45f, 0.0f, 1.0f));
	HeightFog->SetFogDensity(FogDensity);

	FLinearColor FogColor = FMath::Lerp(
		FLinearColor(0.24f, 0.28f, 0.33f, 1.0f),
		FLinearColor(0.06f, 0.08f, 0.12f, 1.0f),
		NightFactor
	);
	if (SiegeFireGlow > 0.01f)
	{
		FogColor = FMath::Lerp(FogColor, FLinearColor(0.48f, 0.16f, 0.07f, 1.0f), SiegeFireGlow * 0.65f);
	}
	HeightFog->SetFogInscatteringColor(FogColor);
	SkyLight->SetIntensity(FMath::Lerp(0.95f, 0.35f, NightFactor) * StormDamp + LightningFlashStrength * 2.5f);
}
