# Run Options

The application supports these commands options when executing from the terminal

```
Usage: cmd [options]

  -h, --help           displays help
  --configFile String  path to the configuration file - default: ./config.yaml
  --inMemory           run the entire application in memory and do not save data in files
  --no-multiThread     use multi-threading to increase performance but also increase RAM usage
  --log String         either: warn or verbose - default: verbose
  --noLogFiles         do not save the logs in files
  --loggerOptionsPath String  path to a custom logger configuration file - https://log4js-node.github.io/log4js-node/appenders.html
  --test               load the application without any configurations and shutdown to test its viability

Version 5.6.3
```
