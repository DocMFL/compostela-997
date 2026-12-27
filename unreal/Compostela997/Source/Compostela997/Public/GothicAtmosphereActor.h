#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "GothicAtmosphereActor.generated.h"

class UDirectionalLightComponent;
class USkyLightComponent;
class UExponentialHeightFogComponent;
class USkyAtmosphereComponent;
class UPostProcessComponent;

/**
 * Controlador de atmósfera gótica atlántica estilo The Witcher 3 (Velen / Galicia de 997).
 * Gestiona ciclo día/noche, niebla volumétrica húmeda, tormentas con relámpagos y el resplandor rojo del asedio de Almanzor.
 */
UCLASS()
class COMPOSTELA997_API AGothicAtmosphereActor : public AActor
{
	GENERATED_BODY()

public:
	AGothicAtmosphereActor();

	virtual void OnConstruction(const FTransform& Transform) override;
	virtual void Tick(float DeltaTime) override;

	/** Dispara un relámpago instantáneo de tormenta atlántica. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Atmosphere")
	void TriggerLightningFlash();

	/** Actualiza luz direccional, niebla volumétrica y gradación gótica según hora y clima. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Atmosphere")
	void ApplyAtmosphere();

	/** Hora del día en formato 0..24 (por defecto 9.2h, mañana nublada). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Atmosphere", meta=(ClampMin="0.0", ClampMax="24.0"))
	float TimeOfDayHours = 9.2f;

	/** Minutos de juego por segundo real (0 = tiempo congelado en editor). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Atmosphere")
	float GameMinutesPerRealSecond = 0.6f;

	/** Intensidad de lluvia/tormenta atlántica (0..1). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Atmosphere", meta=(ClampMin="0.0", ClampMax="1.0"))
	float StormIntensity = 0.25f;

	/** Resplandor de incendios del asedio de Almanzor (0..1). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Atmosphere", meta=(ClampMin="0.0", ClampMax="1.0"))
	float SiegeFireGlow = 0.0f;

protected:
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	TObjectPtr<UDirectionalLightComponent> SunMoonLight;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	TObjectPtr<USkyLightComponent> SkyLight;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	TObjectPtr<USkyAtmosphereComponent> SkyAtmosphere;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	TObjectPtr<UExponentialHeightFogComponent> HeightFog;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	TObjectPtr<UPostProcessComponent> GothicPostProcess;

private:
	float LightningFlashStrength = 0.0f;
	float NextStormLightningTimer = 18.0f;
};
