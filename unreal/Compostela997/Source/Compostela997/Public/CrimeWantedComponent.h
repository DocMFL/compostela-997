#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "CompostelaTypes.h"
#include "CrimeWantedComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_ThreeParams(FOnWantedLevelChanged, EWantedLevel, NewLevel, bool, bIsEvading, FText, Reason);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_ThreeParams(FOnCrowdPanicTriggered, FVector, Epicenter, float, RadiusCm, float, Severity);

/**
 * Sistema de búsqueda y reacción urbana estilo GTA IV medieval (0..4 sellos).
 * Gestiona delitos con testigos, pánico de multitud, persecución de la guardia y enfriamiento por evasión.
 */
UCLASS(ClassGroup=(Compostela), meta=(BlueprintSpawnableComponent))
class COMPOSTELA997_API UCrimeWantedComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UCrimeWantedComponent();

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

	/** Registra un delito (robo, agresión, homicidio, desacato) y escala el nivel de búsqueda si hay testigos. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Crime")
	void ReportCrime(int32 SeverityDelta, int32 FineSilver, const FText& Reason, FVector CrimeLocation, float PanicRadiusCm = 2400.0f);

	/** Marca que un guardia tiene línea de visión con Nuño (reinicia temporizador de evasión). */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Crime")
	void NotifyGuardSpottedPlayer();

	/** Paga la multa pendiente o limpia la búsqueda tras rendirse / indulto del obispo. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Crime")
	void ClearWantedAndBounty(bool bClearBounty = true);

	UFUNCTION(BlueprintPure, Category = "Compostela|Crime")
	EWantedLevel GetWantedLevel() const { return WantedLevel; }

	UFUNCTION(BlueprintPure, Category = "Compostela|Crime")
	int32 GetWantedStars() const { return static_cast<int32>(WantedLevel); }

	UFUNCTION(BlueprintPure, Category = "Compostela|Crime")
	bool IsEvadingGuards() const { return bIsEvading; }

	UFUNCTION(BlueprintPure, Category = "Compostela|Crime")
	int32 GetBountySilver() const { return BountySilver; }

	UPROPERTY(BlueprintAssignable, Category = "Compostela|Crime")
	FOnWantedLevelChanged OnWantedLevelChanged;

	UPROPERTY(BlueprintAssignable, Category = "Compostela|Crime")
	FOnCrowdPanicTriggered OnCrowdPanicTriggered;

protected:
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Compostela|Crime")
	EWantedLevel WantedLevel = EWantedLevel::None;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Compostela|Crime")
	int32 BountySilver = 0;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Compostela|Crime")
	bool bIsEvading = false;

	/** Segundos sin ser visto para empezar el estado de evasión (sellos parpadeantes). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Compostela|Crime")
	float EvadeStartDelaySec = 6.0f;

	/** Segundos totales fuera de vista para enfriar un nivel de búsqueda. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Compostela|Crime")
	float CooldownPerStarSec = 26.0f;

private:
	float TimeSinceLastSeenSec = 0.0f;
	void SetWantedStarsInternal(int32 NewStars, const FText& Reason);
};
