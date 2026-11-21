const SERVICE_MODES = Object.freeze([
  { value: 'Home Visit', label: 'Home visit', phrase: 'at home', icon: 'house' },
  { value: 'Shop Drop-off', label: 'Shop drop-off', phrase: 'at a shop', icon: 'store' }
]);

const SERVICE_MODE_VALUES = Object.freeze(SERVICE_MODES.map((mode) => mode.value));

module.exports = { SERVICE_MODES, SERVICE_MODE_VALUES };
