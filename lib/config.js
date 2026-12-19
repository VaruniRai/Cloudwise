// ABES fictional provider — Problem 2, page 1. All rates in INR.
export const CONFIG = Object.freeze({
  targetUtilization: 0.7,
  minimumInstances: 1,
  scaleUpDelayHours: 1,
  hoursPerDay: 24,
  daysPerMonth: 30,
  iaas: [
    {name:"Small",vCPU:2,ramGB:4,hourly:4,capacity:100},
    {name:"Medium",vCPU:4,ramGB:8,hourly:8,capacity:200},
    {name:"Large",vCPU:8,ramGB:16,hourly:16,capacity:400}
  ],
  reservedDiscount: 0.4,
  paas: {hourly:6,capacity:150,scaleUpStep:1},
  saas: {monthlyPerUser:150},
  onPrem: {upfront:240000,amortizationMonths:36,monthlyUpkeep:3000,capacity:400},
  storagePerGB:2,
  transferPerGB:5,
  maxRps:100000,
  maxUsers:1000000,
  maxGB:1000000
});
