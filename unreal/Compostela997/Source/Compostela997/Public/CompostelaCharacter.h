#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "CompostelaTypes.h"
#include "CompostelaCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UPointLightComponent;
class UCrimeWantedComponent;

/**
 * Protagonista Nuño de Iria.
 * - Alterna cámara 3.ª persona (estilo The Witcher 3 / GTA IV) y 1.ª persona inmersiva (tecla V).
 * - Física con peso e inercia: al esprintar empuja físicamente a peatones en el mercado.
 * - Combate direccional medieval con ventana de parada perfecta y contraataque (riposte).
 * - Antorcha dinámica cálida (tecla T) que interactúa con Lumen y niebla volumétrica.
 */
UCLASS()
class COMPOSTELA997_API ACompostelaCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ACompostelaCharacter();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaTime) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

	/** Alterna entre cámara tercera persona gótica y primera persona. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Camera")
	void ToggleCameraPerspective();

	/** Enciende o apaga la antorcha en mano. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Equipment")
	void ToggleTorch();

	/** Inicia un golpe direccional medieval consumiendo vigor. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Combat")
	void PerformDirectionalAttack();

	/** Comienza guardia/parada (abre ventana de parada perfecta). */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Combat")
	void StartBlock();

	UFUNCTION(BlueprintCallable, Category = "Compostela|Combat")
	void StopBlock();

	/** Aplica daño considerando bloqueo, parada perfecta y retroceso físico. */
	UFUNCTION(BlueprintCallable, Category = "Compostela|Combat")
	float ReceiveMeleeHit(float RawDamage, FVector ImpactDirection, AActor* Attacker);

	UFUNCTION(BlueprintPure, Category = "Compostela|Crime")
	UCrimeWantedComponent* GetCrimeWantedComponent() const { return CrimeWantedComponent; }

protected:
	void MoveForward(float Value);
	void MoveRight(float Value);
	void StartSprint();
	void StopSprint();
	void ToggleCrouchState();
	void CheckSprintPedestrianShove();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Equipment")
	TObjectPtr<UPointLightComponent> TorchLight;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Crime")
	TObjectPtr<UCrimeWantedComponent> CrimeWantedComponent;

	/** Velocidades de movimiento con inercia realista (cm/s). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
	float WalkSpeedCm = 240.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
	float JogSpeedCm = 420.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
	float SprintSpeedCm = 640.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat")
	float MaxHealth = 100.0f;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat")
	float Health = 100.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat")
	float MaxStamina = 100.0f;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat")
	float Stamina = 100.0f;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat")
	ECombatDirection CurrentGuardDirection = ECombatDirection::High;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat")
	bool bIsBlocking = false;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat")
	bool bIsSprinting = false;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Equipment")
	bool bTorchLit = false;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	bool bFirstPersonMode = false;

	/** Ventana de parada perfecta (segundos desde que se pulsa bloqueo). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat")
	float PerfectParryWindowSec = 0.24f;

	/** Impulso físico al empujar peatones corriendo (estilo GTA IV). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Physics")
	float SprintShoveImpulse = 340.0f;

private:
	float BlockStartTimeSec = -10.0f;
	float RiposteWindowRemainingSec = 0.0f;
	float AttackCooldownSec = 0.0f;
	float ShoveCheckTimerSec = 0.0f;
	float TorchFlickerPhase = 0.0f;
};
