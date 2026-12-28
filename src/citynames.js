// What the streets of the app's own city are called, by citystreets.js LINES order. The story knows them by these names, and so do the signs
// at their corners. (By itself, importing nothing: the sheet of signs, facade.js, is painted with them before there is a city)
export const STREETS = ['Foundry Way', 'Pulley Street', 'Pigeon Row', 'Harbor Street', 'Lantern Avenue', 'Lantern Avenue', 'Sluice Lane', 'Tin Street', 'Tin Street', 'Skyway Road', 'Gull Street', 'Noodle Street', 'Dockside', 'Long Haul Road', 'Last Street', 'Last Street'];
/** Each once, as its blade has it (streetsigns.js streetName), and what stop signs say */
export const CITY_SIGNS = [...new Set(STREETS)].map((n) => n.replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave').replace(/ Lane$/, ' Ln').replace(/ Road$/, ' Rd')).concat('STOP');
