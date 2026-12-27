#include "CompostelaCharacter.h"
#include "CrimeWantedComponent.h"
#include "Compostela997.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Kismet/KismetSystemLibrary.h"

ACompostelaCharacter::ACompostelaCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	GetCapsuleComponent()->InitCapsuleSize(38.0f, 90.0f);

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	// Movimiento con peso e inercia estilo GTA IV / The Witcher 3
	if (UCharacterMovementComponent* Move = GetCharacterMovement())
	{
		Move->bOrientRotationToMovement = true;
		Move->RotationRate = FRotator(0.0f, 440.0f, 0.0f);
		Move->MaxWalkSpeed = JogSpeedCm;
		Move->MaxWalkSpeedCrouched = WalkSpeedCm * 0.72f;
		Move->BrakingDecelerationWalking = 1150.0f;
		Move->GroundFriction = 5.5f;
		Move->NavAgentProps.bCanCrouch = true;
	}

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = 310.0f;
	CameraBoom->SocketOffset = FVector(0.0f, 52.0f, 68.0f); // Encuadre hombro estilo Witcher 3
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 9.5f;
	CameraBoom->bEnableCameraRotationLag = true;
	CameraBoom->CameraRotationLagSpeed = 14.0f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;
	FollowCamera->FieldOfView = 72.0f;

	TorchLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("TorchLight"));
	TorchLight->SetupAttachment(RootComponent);
	TorchLight->SetRelativeLocation(FVector(42.0f, -34.0f, 58.0f));
	TorchLight->SetLightColor(FLinearColor(1.0f, 0.56f, 0.22f));
	TorchLight->SetIntensity(0.0f);
	TorchLight->AttenuationRadius = 1250.0f;
	TorchLight->SetVolumetricScatteringIntensity(1.8f);
	TorchLight->CastShadows = true;

	CrimeWantedComponent = CreateDefaultSubobject<UCrimeWantedComponent>(TEXT("CrimeWantedComponent"));
}

void ACompostelaCharacter::BeginPlay()
{
	Super::BeginPlay();
	Health = MaxHealth;
	Stamina = MaxStamina;
}

void ACompostelaCharacter::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (AttackCooldownSec > 0.0f)
	{
		AttackCooldownSec = FMath::Max(0.0f, AttackCooldownSec - DeltaTime);
	}
	if (RiposteWindowRemainingSec > 0.0f)
	{
		RiposteWindowRemainingSec = FMath::Max(0.0f, RiposteWindowRemainingSec - DeltaTime);
	}

	// Consumo / regeneración de vigor
	const bool bMovingFast = bIsSprinting && GetVelocity().Size2D() > JogSpeedCm * 0.85f;
	if (bMovingFast)
	{
		Stamina = FMath::Max(0.0f, Stamina - 16.0f * DeltaTime);
		if (Stamina <= 1.0f)
		{
			StopSprint();
		}
	}
	else if (!bIsBlocking)
	{
		Stamina = FMath::Min(MaxStamina, Stamina + 18.0f * DeltaTime);
	}

	// Empujón físico a peatones si Nuño esprinta entre la multitud
	if (bMovingFast)
	{
		ShoveCheckTimerSec -= DeltaTime;
		if (ShoveCheckTimerSec <= 0.0f)
		{
			ShoveCheckTimerSec = 0.14f;
			CheckSprintPedestrianShove();
		}
	}

	// Parpadeo orgánico de la antorcha gótica
	if (bTorchLit && TorchLight)
	{
		TorchFlickerPhase += DeltaTime * 11.5f;
		const float Flicker = 1.0f + 0.12f * FMath::Sin(TorchFlickerPhase) + 0.07f * FMath::Sin(TorchFlickerPhase * 2.37f);
		TorchLight->SetIntensity(4200.0f * Flicker);
	}
}

void ACompostelaCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	PlayerInputComponent->BindAxis("MoveForward", this, &ACompostelaCharacter::MoveForward);
	PlayerInputComponent->BindAxis("MoveRight", this, &ACompostelaCharacter::MoveRight);
	PlayerInputComponent->BindAxis("Turn", this, &APawn::AddControllerYawInput);
	PlayerInputComponent->BindAxis("LookUp", this, &APawn::AddControllerPitchInput);

	PlayerInputComponent->BindAction("Jump", IE_Pressed, this, &ACharacter::Jump);
	PlayerInputComponent->BindAction("Jump", IE_Released, this, &ACharacter::StopJumping);
	PlayerInputComponent->BindAction("Sprint", IE_Pressed, this, &ACompostelaCharacter::StartSprint);
	PlayerInputComponent->BindAction("Sprint", IE_Released, this, &ACompostelaCharacter::StopSprint);
	PlayerInputComponent->BindAction("Crouch", IE_Pressed, this, &ACompostelaCharacter::ToggleCrouchState);
	PlayerInputComponent->BindAction("Attack", IE_Pressed, this, &ACompostelaCharacter::PerformDirectionalAttack);
	PlayerInputComponent->BindAction("BlockParry", IE_Pressed, this, &ACompostelaCharacter::StartBlock);
	PlayerInputComponent->BindAction("BlockParry", IE_Released, this, &ACompostelaCharacter::StopBlock);
	PlayerInputComponent->BindAction("ToggleTorch", IE_Pressed, this, &ACompostelaCharacter::ToggleTorch);
	PlayerInputComponent->BindAction("ToggleCamera", IE_Pressed, this, &ACompostelaCharacter::ToggleCameraPerspective);
}

void ACompostelaCharacter::MoveForward(float Value)
{
	if (Controller && !FMath::IsNearlyZero(Value))
	{
		const FRotator YawRot(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
		const FVector Forward = FRotationMatrix(YawRot).GetUnitAxis(EAxis::X);
		AddMovementInput(Forward, Value);
	}
}

void ACompostelaCharacter::MoveRight(float Value)
{
	if (Controller && !FMath::IsNearlyZero(Value))
	{
		const FRotator YawRot(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
		const FVector Right = FRotationMatrix(YawRot).GetUnitAxis(EAxis::Y);
		AddMovementInput(Right, Value);
	}
}

void ACompostelaCharacter::StartSprint()
{
	if (Stamina < 12.0f || bIsCrouched)
	{
		return;
	}
	bIsSprinting = true;
	if (UCharacterMovementComponent* Move = GetCharacterMovement())
	{
		Move->MaxWalkSpeed = SprintSpeedCm;
	}
}

void ACompostelaCharacter::StopSprint()
{
	bIsSprinting = false;
	if (UCharacterMovementComponent* Move = GetCharacterMovement())
	{
		Move->MaxWalkSpeed = JogSpeedCm;
	}
}

void ACompostelaCharacter::ToggleCrouchState()
{
	if (bIsCrouched)
	{
		UnCrouch();
	}
	else
	{
		StopSprint();
		Crouch();
	}
}

void ACompostelaCharacter::ToggleCameraPerspective()
{
	bFirstPersonMode = !bFirstPersonMode;
	if (!CameraBoom)
	{
		return;
	}

	if (bFirstPersonMode)
	{
		CameraBoom->TargetArmLength = 0.0f;
		CameraBoom->SocketOffset = FVector(12.0f, 0.0f, 64.0f);
		bUseControllerRotationYaw = true;
		if (UCharacterMovementComponent* Move = GetCharacterMovement())
		{
			Move->bOrientRotationToMovement = false;
		}
	}
	else
	{
		CameraBoom->TargetArmLength = 310.0f;
		CameraBoom->SocketOffset = FVector(0.0f, 52.0f, 68.0f);
		bUseControllerRotationYaw = false;
		if (UCharacterMovementComponent* Move = GetCharacterMovement())
		{
			Move->bOrientRotationToMovement = true;
		}
	}
}

void ACompostelaCharacter::ToggleTorch()
{
	bTorchLit = !bTorchLit;
	if (TorchLight)
	{
		TorchLight->SetIntensity(bTorchLit ? 4200.0f : 0.0f);
	}
}

void ACompostelaCharacter::PerformDirectionalAttack()
{
	if (AttackCooldownSec > 0.0f || Stamina < 14.0f)
	{
		return;
	}

	const bool bIsRiposte = RiposteWindowRemainingSec > 0.0f;
	Stamina = FMath::Max(0.0f, Stamina - (bIsRiposte ? 8.0f : 16.0f));
	AttackCooldownSec = bIsRiposte ? 0.36f : 0.55f;
	RiposteWindowRemainingSec = 0.0f;

	// Traza cuerpo a cuerpo con retroceso físico
	const FVector Start = GetActorLocation() + FVector(0.0f, 0.0f, 40.0f);
	const FVector Forward = GetActorForwardVector();
	const FVector End = Start + Forward * 210.0f;

	TArray<AActor*> ActorsToIgnore;
	ActorsToIgnore.Add(this);
	FHitResult Hit;

	if (UKismetSystemLibrary::SphereTraceSingle(
		this, Start, End, 36.0f, UEngineTypes::ConvertToTraceType(ECC_Pawn),
		false, ActorsToIgnore, EDrawDebugTrace::None, Hit, true))
	{
		if (ACharacter* HitChar = Cast<ACharacter>(Hit.GetActor()))
		{
			const float BaseDamage = bIsRiposte ? 34.0f : 22.0f;
			HitChar->LaunchCharacter(Forward * (bIsRiposte ? 520.0f : 360.0f) + FVector(0.0f, 0.0f, 110.0f), false, false);
			UE_LOG(LogCompostela, Log, TEXT("[Combat] Impacto %s (%.1f daño) sobre %s"),
				bIsRiposte ? TEXT("CONTRAATAQUE") : TEXT("TAJO"), BaseDamage, *HitChar->GetName());

			if (CrimeWantedComponent)
			{
				CrimeWantedComponent->ReportCrime(1, 35, FText::FromString(TEXT("Agresión armada en Compostela")), Hit.ImpactPoint);
			}
		}
	}
}

void ACompostelaCharacter::StartBlock()
{
	bIsBlocking = true;
	BlockStartTimeSec = GetWorld() ? GetWorld()->GetTimeSeconds() : 0.0f;
}

void ACompostelaCharacter::StopBlock()
{
	bIsBlocking = false;
}

float ACompostelaCharacter::ReceiveMeleeHit(float RawDamage, FVector ImpactDirection, AActor* Attacker)
{
	const float Now = GetWorld() ? GetWorld()->GetTimeSeconds() : 0.0f;
	const bool bPerfectParry = bIsBlocking && (Now - BlockStartTimeSec) <= PerfectParryWindowSec;

	if (bPerfectParry)
	{
		RiposteWindowRemainingSec = 0.85f;
		if (ACharacter* AttackerChar = Cast<ACharacter>(Attacker))
		{
			AttackerChar->LaunchCharacter(-ImpactDirection.GetSafeNormal() * 320.0f, false, false);
		}
		UE_LOG(LogCompostela, Log, TEXT("[Combat] ¡Parada perfecta! Ventana de contraataque abierta."));
		return 0.0f;
	}

	const float FinalDamage = bIsBlocking ? RawDamage * 0.25f : RawDamage;
	Health = FMath::Max(0.0f, Health - FinalDamage);
	LaunchCharacter(ImpactDirection.GetSafeNormal() * (bIsBlocking ? 160.0f : 310.0f), false, false);
	return FinalDamage;
}

void ACompostelaCharacter::CheckSprintPedestrianShove()
{
	const FVector Start = GetActorLocation() + FVector(0.0f, 0.0f, 20.0f);
	const FVector Forward = GetActorForwardVector();
	const FVector End = Start + Forward * 105.0f;

	TArray<AActor*> ActorsToIgnore;
	ActorsToIgnore.Add(this);
	FHitResult Hit;

	if (UKismetSystemLibrary::SphereTraceSingle(
		this, Start, End, 42.0f, UEngineTypes::ConvertToTraceType(ECC_Pawn),
		false, ActorsToIgnore, EDrawDebugTrace::None, Hit, true))
	{
		if (ACharacter* Pedestrian = Cast<ACharacter>(Hit.GetActor()))
		{
			Pedestrian->LaunchCharacter(Forward * SprintShoveImpulse + FVector(0.0f, 0.0f, 80.0f), false, false);
		}
	}
}
