#include "CompostelaGameMode.h"
#include "CompostelaCharacter.h"

ACompostelaGameMode::ACompostelaGameMode()
{
	DefaultPawnClass = ACompostelaCharacter::StaticClass();
}
